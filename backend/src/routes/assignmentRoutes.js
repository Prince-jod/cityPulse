const router = require("express").Router();
const controller = require("../controllers/assignmentController");
const { requireLogin, allowRoles } = require("../middleware/authMiddleware");

router.use(requireLogin);

router.post("/", allowRoles("authority"), controller.createAssignment);
router.get("/", allowRoles("authority", "team"), controller.getAssignments);
router.patch("/:id/accept", allowRoles("team"), controller.acceptAssignment);
router.patch("/:id/reject", allowRoles("team"), controller.rejectAssignment);
router.patch("/:id/complete", allowRoles("team"), controller.completeAssignment);

module.exports = router;
