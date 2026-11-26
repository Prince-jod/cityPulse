const router = require("express").Router();
const controller = require("../controllers/confirmationController");
const { requireLogin, allowRoles } = require("../middleware/authMiddleware");

router.use(requireLogin);

router.get("/my-confirmations", allowRoles("citizen"), controller.getMyConfirmations);
router.post("/:id/confirm", allowRoles("citizen"), controller.confirmIncident);
router.get("/:id/confirmations", allowRoles("authority"), controller.getIncidentConfirmations);

module.exports = router;
