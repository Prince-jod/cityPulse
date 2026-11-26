const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const ApiResponse = require("./utils/ApiResponse");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "10kb" }));

// Safety: remove keys that start with "$" or contain "." (stops NoSQL injection).
function cleanObject(data) {
  if (!data || typeof data !== "object") return data;
  for (const key of Object.keys(data)) {
    if (key.startsWith("$") || key.includes(".")) delete data[key];
    else cleanObject(data[key]);
  }
  return data;
}
app.use((req, res, next) => {
  cleanObject(req.body);
  cleanObject(req.query);
  cleanObject(req.params);
  next();
});

if (process.env.NODE_ENV === "development") app.use(morgan("dev"));
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: { success: false, message: "Too many attempts, try later" } }));

app.get("/api/health", (req, res) => res.json(new ApiResponse(200, { uptime: process.uptime() }, "CityPulse API is running")));
app.use("/api/auth", require("./routes/authRoutes"));
// confirmationRoutes first, so "/my-confirmations" is not mistaken for an incident id
app.use("/api/incidents", require("./routes/confirmationRoutes"));
app.use("/api/incidents", require("./routes/incidentRoutes"));
app.use("/api/assignments", require("./routes/assignmentRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/authority", require("./routes/authorityRoutes"));

app.use(notFound);
app.use(errorHandler);
module.exports = app;
