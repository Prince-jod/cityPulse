const router = require("express").Router();
const controller = require("../controllers/authorityController");
const { requireLogin, allowRoles } = require("../middleware/authMiddleware");

router.use(requireLogin, allowRoles("authority")); // authority only

router.get("/dashboard", controller.getDashboard);
router.get("/teams", controller.getTeams);
router.post("/users", controller.createStaffAccount);
router.get("/audit/:incidentId", controller.getAuditTrail);

module.exports = router;
