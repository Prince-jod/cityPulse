const IncidentConfirmation = require("../models/IncidentConfirmation");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const confirmationService = require("../services/confirmationService");

// POST /api/incidents/:id/confirm  (citizen)
exports.confirmIncident = asyncHandler(async (req, res) => {
  const confirmationCount = await confirmationService.confirmIncident(req.user, req.params.id);
  res.status(201).json(new ApiResponse(201, { confirmationCount }, "Confirmed"));
});

// GET /api/incidents/:id/confirmations  (authority)
exports.getIncidentConfirmations = asyncHandler(async (req, res) => {
  const confirmations = await IncidentConfirmation.find({ incident: req.params.id }).populate("user", "name");
  res.json(new ApiResponse(200, confirmations));
});

// GET /api/incidents/my-confirmations  (citizen)
exports.getMyConfirmations = asyncHandler(async (req, res) => {
  const confirmations = await IncidentConfirmation.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .populate("incident", "title address status category");
  res.json(new ApiResponse(200, confirmations));
});
