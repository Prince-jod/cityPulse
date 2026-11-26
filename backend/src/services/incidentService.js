const Incident = require("../models/Incident");
const ApiError = require("../utils/ApiError");
const { saveAuditLog } = require("./auditService");
const { sendNotification } = require("./notificationService");
const { findSimilarIncidents } = require("./duplicateService");
const { emitToRoom } = require("../sockets/socket");

// Allowed status changes. Example: "pending" can only become "verified" or "rejected".
const ALLOWED_STATUS_CHANGES = {
  pending: ["verified", "rejected"],
  verified: ["assigned"],
  assigned: ["in_progress", "verified"],
  in_progress: ["resolved"],
};

// MongoDB wants [longitude, latitude]. Check the numbers are real.
function makeCoordinates(longitude, latitude) {
  const lng = Number(longitude);
  const lat = Number(latitude);
  const isValid = lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
  if (!isValid) throw new ApiError(400, "Invalid location");
  return [lng, lat];
}

// Tell the incident room and the authority room that something changed.
function broadcastIncidentUpdate(incident) {
  emitToRoom(`incident:${incident._id}`, "incident:updated", incident);
  emitToRoom("authority", "incident:updated", incident);
}

exports.reportIncident = async (user, formData, imageUrls) => {
  if (!Incident.CATEGORIES.includes(formData.category)) throw new ApiError(400, "Invalid category");
  const coordinates = makeCoordinates(formData.longitude, formData.latitude);

  // Look for similar reports BEFORE saving, so we do not match the new one with itself.
  const similarIncidents = await findSimilarIncidents({
    coordinates,
    category: formData.category,
    description: formData.description || "",
  });

  // Status and priority are set by the server, never by the user.
  const incident = await Incident.create({
    title: formData.title,
    description: formData.description,
    category: formData.category,
    location: { type: "Point", coordinates },
    address: formData.address,
    images: imageUrls,
    reporter: user._id,
  });

  await saveAuditLog(user._id, "incident.created", "Incident", incident._id, null, { status: "pending" });
  emitToRoom("authority", "incident:created", incident);

  return { incident, similarIncidents };
};

exports.findNearbyIncidents = async ({ longitude, latitude, radius, category, status }) => {
  const coordinates = makeCoordinates(longitude, latitude);
  const maxDistance = Math.min(Number(radius) || 2000, 50000); // meters, up to 50 km

  const query = {
    // $near also sorts the results: nearest first.
    location: { $near: { $geometry: { type: "Point", coordinates }, $maxDistance: maxDistance } },
    status: status ? String(status) : { $ne: "rejected" },
  };
  if (category) query.category = String(category);

  return Incident.find(query).limit(100).select("-__v");
};

// Authority: verify, reject, or change priority.
exports.reviewIncident = async (authority, incidentId, { status, priority }) => {
  const incident = await Incident.findById(incidentId);
  if (!incident) throw new ApiError(404, "Incident not found");

  if (status) {
    if (!["verified", "rejected"].includes(status)) throw new ApiError(400, "You can only verify or reject");
    if (!ALLOWED_STATUS_CHANGES[incident.status]?.includes(status)) {
      throw new ApiError(409, `Cannot change status from ${incident.status} to ${status}`);
    }
    await saveAuditLog(authority._id, `incident.${status}`, "Incident", incident._id, incident.status, status);
    incident.status = status;
    await sendNotification(incident.reporter, `incident_${status}`, `Your report "${incident.title}" was ${status}`, incident._id);
  }

  if (priority) {
    if (!Incident.PRIORITIES.includes(priority)) throw new ApiError(400, "Invalid priority");
    await saveAuditLog(authority._id, "incident.priority_changed", "Incident", incident._id, incident.priority, priority);
    incident.priority = priority;
  }

  await incident.save();
  broadcastIncidentUpdate(incident);
  return incident;
};
