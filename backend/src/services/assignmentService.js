const Incident = require("../models/Incident");
const Assignment = require("../models/Assignment");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { saveAuditLog } = require("./auditService");
const { sendNotification } = require("./notificationService");
const { emitToRoom } = require("../sockets/socket");

function broadcastIncidentUpdate(incident) {
  emitToRoom(`incident:${incident._id}`, "incident:updated", incident);
  emitToRoom("authority", "incident:updated", incident);
}

// Authority sends a team to an incident.
exports.assignTeam = async (authority, incidentId, teamId, note) => {
  // Step 1: mark the team busy. This only works if the team is free right now,
  // so two authorities can never grab the same team at the same moment.
  const team = await User.findOneAndUpdate({ _id: teamId, role: "team", isAvailable: true }, { isAvailable: false });
  if (!team) throw new ApiError(409, "Team not found or already busy");

  try {
    // Step 2: move the incident from "verified" to "assigned".
    const incident = await Incident.findOneAndUpdate({ _id: incidentId, status: "verified" }, { status: "assigned" }, { new: true });
    if (!incident) throw new ApiError(409, "Incident must exist and be verified first");

    // Step 3: create the assignment. The unique index allows only one live assignment per incident.
    let assignment;
    try {
      assignment = await Assignment.create({ incident: incidentId, team: teamId, assignedBy: authority._id, note });
    } catch (error) {
      await Incident.findByIdAndUpdate(incidentId, { status: "verified" }); // undo step 2
      throw error;
    }

    await saveAuditLog(authority._id, "incident.team_assigned", "Incident", incident._id, "verified", { team: teamId });
    await sendNotification(teamId, "assignment_new", `New assignment: ${incident.title}`, incident._id);
    await sendNotification(incident.reporter, "incident_assigned", `A team was assigned to "${incident.title}"`, incident._id);
    emitToRoom(`team:${teamId}`, "assignment:new", assignment);
    broadcastIncidentUpdate(incident);
    return assignment;
  } catch (error) {
    await User.findByIdAndUpdate(teamId, { isAvailable: true }); // undo step 1
    throw error;
  }
};

// Only the team that owns the assignment, in the right state, can change it.
function findMyAssignment(assignmentId, teamId, expectedStatus) {
  return { _id: assignmentId, team: teamId, status: expectedStatus };
}

exports.acceptAssignment = async (team, assignmentId) => {
  const assignment = await Assignment.findOneAndUpdate(findMyAssignment(assignmentId, team._id, "pending"), { status: "accepted" }, { new: true });
  if (!assignment) throw new ApiError(409, "Assignment not found or not pending");

  const incident = await Incident.findByIdAndUpdate(assignment.incident, { status: "in_progress" }, { new: true });
  await saveAuditLog(team._id, "assignment.accepted", "Assignment", assignment._id, "pending", "accepted");
  await sendNotification(incident.reporter, "work_started", `Work started on "${incident.title}"`, incident._id);
  emitToRoom("authority", "assignment:updated", assignment);
  broadcastIncidentUpdate(incident);
  return assignment;
};

exports.rejectAssignment = async (team, assignmentId) => {
  const assignment = await Assignment.findOneAndUpdate(findMyAssignment(assignmentId, team._id, "pending"), { status: "rejected" }, { new: true });
  if (!assignment) throw new ApiError(409, "Assignment not found or not pending");

  await User.findByIdAndUpdate(team._id, { isAvailable: true }); // team is free again
  const incident = await Incident.findByIdAndUpdate(assignment.incident, { status: "verified" }, { new: true });
  await saveAuditLog(team._id, "assignment.rejected", "Assignment", assignment._id, "pending", "rejected");
  emitToRoom("authority", "assignment:updated", assignment);
  broadcastIncidentUpdate(incident);
  return assignment;
};

exports.completeAssignment = async (team, assignmentId) => {
  const assignment = await Assignment.findOneAndUpdate(findMyAssignment(assignmentId, team._id, "accepted"), { status: "completed" }, { new: true });
  if (!assignment) throw new ApiError(409, "Assignment not found or not accepted");

  await User.findByIdAndUpdate(team._id, { isAvailable: true });
  const incident = await Incident.findByIdAndUpdate(assignment.incident, { status: "resolved" }, { new: true });
  await saveAuditLog(team._id, "incident.resolved", "Incident", incident._id, "in_progress", "resolved");
  await sendNotification(incident.reporter, "incident_resolved", `"${incident.title}" has been resolved`, incident._id);
  emitToRoom("authority", "assignment:updated", assignment);
  broadcastIncidentUpdate(incident);
  return assignment;
};
