const Assignment = require("../models/Assignment");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const assignmentService = require("../services/assignmentService");

// POST /api/assignments  (authority)
exports.createAssignment = asyncHandler(async (req, res) => {
  const { incidentId, teamId, note } = req.body;
  if (!incidentId || !teamId) throw new ApiError(400, "incidentId and teamId are required");

  const assignment = await assignmentService.assignTeam(req.user, incidentId, teamId, note);
  res.status(201).json(new ApiResponse(201, assignment, "Team assigned"));
});

// GET /api/assignments  (team sees its own, authority sees all)
exports.getAssignments = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === "team") filter.team = req.user._id;
  if (req.query.status) filter.status = String(req.query.status);

  const assignments = await Assignment.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("incident", "title address category priority status location")
    .populate("team", "name");
  res.json(new ApiResponse(200, assignments));
});

// PATCH /api/assignments/:id/accept  (team)
exports.acceptAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.acceptAssignment(req.user, req.params.id);
  res.json(new ApiResponse(200, assignment, "Accepted"));
});

// PATCH /api/assignments/:id/reject  (team)
exports.rejectAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.rejectAssignment(req.user, req.params.id);
  res.json(new ApiResponse(200, assignment, "Rejected"));
});

// PATCH /api/assignments/:id/complete  (team)
exports.completeAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.completeAssignment(req.user, req.params.id);
  res.json(new ApiResponse(200, assignment, "Incident resolved"));
});
