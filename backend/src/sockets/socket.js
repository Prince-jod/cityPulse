const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Incident = require("../models/Incident");
const Assignment = require("../models/Assignment");
const IncidentConfirmation = require("../models/IncidentConfirmation");

let io;

// Can this user join the room of this incident?
async function canJoinIncidentRoom(user, incident) {
  if (user.role === "authority") return true;
  if (String(incident.reporter) === String(user._id)) return true;

  if (user.role === "citizen") {
    return !!(await IncidentConfirmation.exists({ incident: incident._id, user: user._id }));
  }
  if (user.role === "team") {
    return !!(await Assignment.exists({ incident: incident._id, team: user._id }));
  }
  return false;
}

exports.setupSocket = (httpServer) => {
  io = new Server(httpServer, { cors: { origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true } });

  // Check the login token BEFORE the connection is allowed.
  io.use(async (socket, next) => {
    try {
      const tokenData = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
      const user = await User.findById(tokenData.id);
      if (!user) throw new Error("User not found");
      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.user;

    // The SERVER chooses these rooms. The client cannot pick them.
    socket.join(`user:${user._id}`);
    if (user.role === "authority") socket.join("authority");
    if (user.role === "team") socket.join(`team:${user._id}`);

    // Incident rooms are checked every time someone asks to join.
    socket.on("incident:join", async (incidentId, reply) => {
      try {
        const incident = await Incident.findById(incidentId).select("reporter");
        if (!incident) throw new Error("Incident not found");
        if (!(await canJoinIncidentRoom(user, incident))) throw new Error("Not allowed");
        socket.join(`incident:${incidentId}`);
        if (reply) reply({ ok: true });
      } catch (error) {
        if (reply) reply({ ok: false, error: error.message });
      }
    });

    socket.on("incident:leave", (incidentId) => socket.leave(`incident:${incidentId}`));
  });
};

// Send a live message to everyone in a room.
exports.emitToRoom = (room, eventName, data) => {
  if (io) io.to(room).emit(eventName, data);
};
