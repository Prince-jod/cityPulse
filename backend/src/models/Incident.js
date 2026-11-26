const mongoose = require("mongoose");
const CATEGORIES = ["accident", "water_leak", "power_outage", "garbage", "damaged_road", "traffic", "other"];
const STATUSES = ["pending", "verified", "rejected", "assigned", "in_progress", "resolved"];
const PRIORITIES = ["low", "medium", "high", "critical"];
const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: String, enum: CATEGORIES, required: true },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true }, // [longitude, latitude]
    },
    address: { type: String, trim: true, maxlength: 200 }, // readable place, e.g. "Main St, near City Hospital"
    images: [String],
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    priority: { type: String, enum: PRIORITIES, default: "medium" },
    status: { type: String, enum: STATUSES, default: "pending" },
    confirmationCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
incidentSchema.index({ location: "2dsphere" });
incidentSchema.index({ status: 1, createdAt: -1 });
incidentSchema.index({ reporter: 1, createdAt: -1 });
incidentSchema.index({ category: 1, status: 1 });
const Incident = mongoose.model("Incident", incidentSchema);
Incident.CATEGORIES = CATEGORIES;
Incident.PRIORITIES = PRIORITIES;
module.exports = Incident;
