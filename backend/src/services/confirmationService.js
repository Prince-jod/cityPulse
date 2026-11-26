const mongoose = require("mongoose");
const Incident = require("../models/Incident");
const IncidentConfirmation = require("../models/IncidentConfirmation");
const ApiError = require("../utils/ApiError");
const { emitToRoom } = require("../sockets/socket");

// A citizen confirms "yes, this problem is real".
// Two safety tools work together:
//   1. A unique index (incident + user) stops the same person confirming twice.
//   2. A transaction saves the confirmation and the counter together, or neither.
exports.confirmIncident = async (user, incidentId) => {
  const session = await mongoose.startSession();
  try {
    let newCount;

    await session.withTransaction(async () => {
      const incident = await Incident.findById(incidentId).session(session);
      if (!incident) throw new ApiError(404, "Incident not found");
      if (["rejected", "resolved"].includes(incident.status)) throw new ApiError(409, "This incident is closed");
      if (String(incident.reporter) === String(user._id)) throw new ApiError(400, "You cannot confirm your own report");

      await IncidentConfirmation.create([{ incident: incident._id, user: user._id }], { session });

      const updatedIncident = await Incident.findByIdAndUpdate(
        incident._id,
        { $inc: { confirmationCount: 1 } },
        { new: true, session }
      );
      newCount = updatedIncident.confirmationCount;
    });

    const liveData = { incidentId, confirmationCount: newCount };
    emitToRoom(`incident:${incidentId}`, "incident:confirmed", liveData);
    emitToRoom("authority", "incident:confirmed", liveData);
    return newCount;
  } catch (error) {
    // 11000 = MongoDB "duplicate key" error, so this user already confirmed.
    const isDuplicate = error.code === 11000 || String(error.message).includes("E11000");
    if (isDuplicate) throw new ApiError(409, "You already confirmed this incident");
    throw error;
  } finally {
    session.endSession();
  }
};
