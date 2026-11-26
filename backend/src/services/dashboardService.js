const Incident = require("../models/Incident");

const OPEN_STATUSES = ["pending", "verified", "assigned", "in_progress"];

// All numbers for the authority dashboard.
exports.getDashboardStats = async () => {
  // $facet runs several counts in ONE trip to the database.
  const [counts] = await Incident.aggregate([
    {
      $facet: {
        total: [{ $count: "count" }],
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        byCategory: [{ $group: { _id: "$category", n: { $sum: 1 } } }],
        critical: [{ $match: { priority: "critical", status: { $in: OPEN_STATUSES } } }, { $count: "count" }],
      },
    },
  ]);

  const statusCount = {};
  counts.byStatus.forEach((row) => { statusCount[row._id] = row.count; });

  const [recentIncidents, unresolvedIncidents] = await Promise.all([
    Incident.find().sort({ createdAt: -1 }).limit(10).select("title address category status priority createdAt"),
    Incident.find({ status: { $in: OPEN_STATUSES } }).sort({ createdAt: 1 }).limit(10).select("title address status priority createdAt"),
  ]);

  return {
    total: counts.total[0]?.count || 0,
    pending: statusCount.pending || 0,
    verified: statusCount.verified || 0,
    active: (statusCount.assigned || 0) + (statusCount.in_progress || 0),
    resolved: statusCount.resolved || 0,
    critical: counts.critical[0]?.count || 0,
    byCategory: counts.byCategory,
    recent: recentIncidents,
    unresolved: unresolvedIncidents,
  };
};
