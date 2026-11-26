const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const dashboardService = require("../services/dashboardService");

// GET /api/authority/dashboard
exports.getDashboard = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getDashboardStats();
  res.json(new ApiResponse(200, stats));
});

// GET /api/authority/teams
exports.getTeams = asyncHandler(async (req, res) => {
  const teams = await User.find({ role: "team" }).select("name email isAvailable");
  res.json(new ApiResponse(200, teams));
});

// POST /api/authority/users
// The ONLY way to create team or authority accounts.
exports.createStaffAccount = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!["team", "authority"].includes(role)) throw new ApiError(400, "role must be team or authority");

  const user = await User.create({ name, email, password, role });
  res.status(201).json(new ApiResponse(201, { id: user._id, email: user.email, role: user.role }, "Account created"));
});

// GET /api/authority/audit/:incidentId - full history of one incident
exports.getAuditTrail = asyncHandler(async (req, res) => {
  const logs = await AuditLog.find({ entityType: "Incident", entityId: req.params.incidentId })
    .sort({ createdAt: 1 })
    .populate("actor", "name role");
  res.json(new ApiResponse(200, logs));
});
