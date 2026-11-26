const Notification = require("../models/Notification");
const User = require("../models/User");
const Incident = require("../models/Incident");
const { emitToRoom } = require("../sockets/socket");
const { sendIncidentEmail } = require("./emailService");

// Email the user about this event (runs in the background, never breaks the request).
async function emailUser(userId, message, incidentId) {
  try {
    const user = await User.findById(userId).select("name email");
    const incident = incidentId ? await Incident.findById(incidentId).select("title address location") : null;
    if (user) await sendIncidentEmail(user, message, incident);
  } catch (error) {
    console.error("Could not send email:", error.message);
  }
}

// Save a notification, push it live, and send an email.
exports.sendNotification = async (userId, type, message, incidentId) => {
  const notification = await Notification.create({ recipient: userId, type, message, incident: incidentId });
  emitToRoom(`user:${userId}`, "notification:new", notification);
  emailUser(userId, message, incidentId); // no await on purpose
  return notification;
};
