const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    incident: { type: mongoose.Schema.Types.ObjectId, ref: "Incident", required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    message: { type: String, required: true, maxlength: 1000 },
    images: [String],
  },
  { timestamps: true }
);
schema.index({ incident: 1, createdAt: 1 });
module.exports = mongoose.model("IncidentUpdate", schema);
