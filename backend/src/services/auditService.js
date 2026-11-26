const AuditLog = require("../models/AuditLog");

// Save "who did what, and what changed" for important actions.
exports.saveAuditLog = (userId, action, entityType, entityId, oldValue, newValue) =>
  AuditLog.create({ actor: userId, action, entityType, entityId, previousValue: oldValue, newValue });
