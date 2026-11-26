const Incident = require("../models/Incident");
const IncidentUpdate = require("../models/IncidentUpdate");
const Assignment = require("../models/Assignment");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const incidentService = require("../services/incidentService");
const duplicateService = require("../services/duplicateService");
const { sendNotification } = require("../services/notificationService");
const { emitToRoom } = require("../sockets/socket");

// POST /api/incidents  (citizen)
exports.reportIncident = asyncHandler(async (req, res) => {
  const result = await incidentService.reportIncident(req.user, req.body, req.imageUrls);
  const data = { incident: result.incident, possibleDuplicates: result.similarIncidents };
  res.status(201).json(new ApiResponse(201, data, "Incident reported"));
});

// GET /api/incidents  (authority) - with filters and pages
exports.getAllIncidents = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 20, 100);

  const filter = {};
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.priority) filter.priority = String(req.query.priority);

  const [items, total] = await Promise.all([
    Incident.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("reporter", "name"),
    Incident.countDocuments(filter),
  ]);

  res.json(new ApiResponse(200, { items, total, page, pages: Math.ceil(total / limit) }));
});

// GET /api/incidents/mine  (citizen)
exports.getMyIncidents = asyncHandler(async (req, res) => {
  const incidents = await Incident.find({ reporter: req.user._id }).sort({ createdAt: -1 });
  res.json(new ApiResponse(200, incidents));
});

// GET /api/incidents/nearby?lng=..&lat=..&radius=..
exports.getNearbyIncidents = asyncHandler(async (req, res) => {
  const { lng, lat, radius, category, status } = req.query;
  const incidents = await incidentService.findNearbyIncidents({ longitude: lng, latitude: lat, radius, category, status });
  res.json(new ApiResponse(200, incidents));
});

// GET /api/incidents/:id
exports.getIncidentById = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate("reporter", "name");
  if (!incident) throw new ApiError(404, "Incident not found");
  res.json(new ApiResponse(200, incident));
});

// PATCH /api/incidents/:id  (authority) - verify, reject, or set priority
exports.updateIncident = asyncHandler(async (req, res) => {
  const { status, priority } = req.body;
  const incident = await incidentService.reviewIncident(req.user, req.params.id, { status, priority });
  res.json(new ApiResponse(200, incident, "Incident updated"));
});

// GET /api/incidents/:id/duplicates  (authority)
exports.getSimilarIncidents = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) throw new ApiError(404, "Incident not found");

  const similar = await duplicateService.findSimilarIncidents({
    coordinates: incident.location.coordinates,
    category: incident.category,
    description: incident.description,
    ignoreIncidentId: incident._id,
  });
  res.json(new ApiResponse(200, similar));
});

// GET /api/incidents/:id/updates
exports.getProgressUpdates = asyncHandler(async (req, res) => {
  const updates = await IncidentUpdate.find({ incident: req.params.id }).sort({ createdAt: 1 }).populate("author", "name");
  res.json(new ApiResponse(200, updates));
});

// POST /api/incidents/:id/updates  (team) - progress message + proof photos
exports.postProgressUpdate = asyncHandler(async (req, res) => {
  const incidentId = req.params.id;

  // Only a team with an ACCEPTED assignment for this incident may post.
  const hasAssignment = await Assignment.exists({ incident: incidentId, team: req.user._id, status: "accepted" });
  if (!hasAssignment) throw new ApiError(403, "You have no accepted assignment for this incident");
  if (!req.body.message) throw new ApiError(400, "message is required");

  const update = await IncidentUpdate.create({
    incident: incidentId,
    author: req.user._id,
    message: req.body.message,
    images: req.imageUrls,
  });

  const incident = await Incident.findById(incidentId);
  await sendNotification(incident.reporter, "work_progress", `Progress update on "${incident.title}"`, incident._id);
  emitToRoom(`incident:${incidentId}`, "incident:progress", update);
  emitToRoom("authority", "incident:progress", update);

  res.status(201).json(new ApiResponse(201, update, "Progress posted"));
});
