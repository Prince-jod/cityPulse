require("dotenv").config();
const http = require("http");
const app = require("./app");
const connectDB = require("./config/db");
const { setupSocket } = require("./sockets/socket");

(async () => {
  await connectDB();
  // Make sure indexes (2dsphere, unique, partial unique) exist.
  await Promise.all(Object.values(require("mongoose").models).map((m) => m.init()));
  const server = http.createServer(app);
  setupSocket(server);
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => console.log(`CityPulse API on :${PORT}`));
  process.on("unhandledRejection", (e) => { console.error(e); server.close(() => process.exit(1)); });
})();
