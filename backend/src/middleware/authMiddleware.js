const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// Step 1: make sure the user is logged in. Puts the user in req.user.
exports.requireLogin = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) throw new ApiError(401, "Please log in first");

  const token = header.split(" ")[1];
  let tokenData;
  try {
    tokenData = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    const message = error.name === "TokenExpiredError" ? "Token expired, please log in again" : "Invalid token";
    throw new ApiError(401, message);
  }

  const user = await User.findById(tokenData.id);
  if (!user) throw new ApiError(401, "This user no longer exists");

  const changedAt = user.passwordChangedAt ? user.passwordChangedAt.getTime() : 0;
  if (tokenData.iat * 1000 < changedAt) throw new ApiError(401, "Password was changed, please log in again");

  req.user = user;
  next();
});

// Step 2: only let certain roles in. Example: allowRoles("authority")
exports.allowRoles = (...roles) => (req, res, next) => {
  if (roles.includes(req.user.role)) return next();
  next(new ApiError(403, "You are not allowed to do this"));
};
