const router = require("express").Router();
const controller = require("../controllers/incidentController");
const { requireLogin, allowRoles } = require("../middleware/authMiddleware");
const { upload, processImages } = require("../middleware/upload");

router.use(requireLogin); // every incident route needs a logged-in user

router.post("/", allowRoles("citizen"), upload, processImages, controller.reportIncident);
router.get("/", allowRoles("authority"), controller.getAllIncidents);
router.get("/mine", allowRoles("citizen"), controller.getMyIncidents);

// Keep "nearby" ABOVE "/:id", otherwise Express thinks "nearby" is an id.
router.get("/nearby", allowRoles("citizen", "authority"), controller.getNearbyIncidents);

router.get("/:id", controller.getIncidentById);
router.patch("/:id", allowRoles("authority"), controller.updateIncident);
router.get("/:id/duplicates", allowRoles("authority"), controller.getSimilarIncidents);

router.get("/:id/updates", controller.getProgressUpdates);
router.post("/:id/updates", allowRoles("team"), upload, processImages, controller.postProgressUpdate);

module.exports = router;
