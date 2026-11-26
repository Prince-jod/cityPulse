const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    incident: { type: mongoose.Schema.Types.ObjectId, ref: "Incident", required: true },
    team: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["pending", "accepted", "rejected", "completed"], default: "pending" },
    note: String,
  },
  { timestamps: true }
);
schema.index({ team: 1, status: 1, createdAt: -1 });
// Only ONE live assignment per incident.
schema.index({ incident: 1 }, { unique: true, partialFilterExpression: { status: { $in: ["pending", "accepted"] } } });
module.exports = mongoose.model("Assignment", schema);
