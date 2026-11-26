const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    incident: { type: mongoose.Schema.Types.ObjectId, ref: "Incident", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);
schema.index({ incident: 1, user: 1 }, { unique: true }); // guards against duplicate confirmations under concurrency
schema.index({ user: 1, createdAt: -1 });
module.exports = mongoose.model("IncidentConfirmation", schema);
