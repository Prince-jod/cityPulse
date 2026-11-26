const crypto = require("crypto");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const generateToken = require("../utils/generateToken");
const emailService = require("../services/emailService");

const ROLE_NAMES = { citizen: "citizen", authority: "admin (authority)", team: "response team" };

// Only send safe fields to the browser. Never send the password.
function makeSafeUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

function makeLoginData(user) {
  return { user: makeSafeUser(user), token: generateToken(user._id) };
}

function checkNewPassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    throw new ApiError(400, "New password must be at least 8 characters");
  }
}

// POST /api/auth/register
// Anyone can register, but they ALWAYS become a citizen.
exports.registerUser = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if ([name, email, password].some((value) => typeof value !== "string")) {
    throw new ApiError(400, "name, email and password are required");
  }

  const user = await User.create({ name, email, password, role: "citizen" });
  emailService.sendWelcomeEmail(user); // runs in the background
  res.status(201).json(new ApiResponse(201, makeLoginData(user), "Registered"));
});

// POST /api/auth/login
// The person must choose how they log in: citizen, authority (admin) or team.
exports.loginUser = asyncHandler(async (req, res) => {
  const { email, password, role } = req.body;
  if (typeof email !== "string" || typeof password !== "string") {
    throw new ApiError(400, "email and password are required");
  }
  if (!ROLE_NAMES[role]) throw new ApiError(400, "Please choose: citizen, admin or response team");

  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
  const passwordIsCorrect = user && (await user.matchPassword(password));
  if (!passwordIsCorrect) throw new ApiError(401, "Wrong email or password"); // same message on purpose

  // Password is right, but they picked the wrong type of login.
  if (user.role !== role) throw new ApiError(403, `This is not a ${ROLE_NAMES[role]} account. Choose the correct login type.`);

  res.json(new ApiResponse(200, makeLoginData(user), "Logged in"));
});

// GET /api/auth/me
exports.getMyProfile = (req, res) => {
  res.json(new ApiResponse(200, { user: makeSafeUser(req.user) }));
};

// PATCH /api/auth/change-password  (logged in)
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== "string") throw new ApiError(400, "Current password is required");
  checkNewPassword(newPassword);

  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.matchPassword(currentPassword))) throw new ApiError(401, "Current password is wrong");
  if (currentPassword === newPassword) throw new ApiError(400, "New password must be different");

  user.password = newPassword; // hashed automatically before saving
  await user.save();
  emailService.sendPasswordChangedEmail(user);

  // Old tokens stop working now, so give this device a fresh one.
  res.json(new ApiResponse(200, makeLoginData(user), "Password changed"));
});

// POST /api/auth/forgot-password
// Always gives the same answer, so nobody can find out which emails are registered.
exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (typeof email !== "string") throw new ApiError(400, "email is required");

  const user = await User.findOne({ email: email.toLowerCase() });
  if (user) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex"); // we store only the hash
    await User.updateOne(
      { _id: user._id },
      { resetPasswordToken: tokenHash, resetPasswordExpires: new Date(Date.now() + 30 * 60 * 1000) }
    );
    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    emailService.sendResetPasswordEmail(user, `${clientUrl}/reset-password/${rawToken}`);
  }
  res.json(new ApiResponse(200, null, "If this email is registered, a reset link has been sent"));
});

// POST /api/auth/reset-password/:token
exports.resetPassword = asyncHandler(async (req, res) => {
  checkNewPassword(req.body.password);

  const tokenHash = crypto.createHash("sha256").update(req.params.token).digest("hex");
  const user = await User.findOne({
    resetPasswordToken: tokenHash,
    resetPasswordExpires: { $gt: new Date() },
  }).select("+resetPasswordToken +resetPasswordExpires");
  if (!user) throw new ApiError(400, "This reset link is invalid or has expired");

  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  emailService.sendPasswordChangedEmail(user);

  res.json(new ApiResponse(200, makeLoginData(user), "Password reset"));
});
