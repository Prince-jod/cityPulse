const router = require("express").Router();
const controller = require("../controllers/notificationController");
const { requireLogin } = require("../middleware/authMiddleware");

router.use(requireLogin);

router.get("/", controller.getMyNotifications);
router.patch("/:id/read", controller.markAsRead);

module.exports = router;
