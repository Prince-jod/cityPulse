const router = require("express").Router();
const controller = require("../controllers/authController");
const { requireLogin } = require("../middleware/authMiddleware");

router.post("/register", controller.registerUser);
router.post("/login", controller.loginUser);
router.get("/me", requireLogin, controller.getMyProfile);

router.patch("/change-password", requireLogin, controller.changePassword);
router.post("/forgot-password", controller.forgotPassword);
router.post("/reset-password/:token", controller.resetPassword);

module.exports = router;
