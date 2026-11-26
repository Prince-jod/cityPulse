const ApiError = require("../utils/ApiError");
exports.notFound = (req, res, next) => next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
exports.errorHandler = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message;
  if (err.name === "ValidationError") { status = 400; message = Object.values(err.errors).map((e) => e.message).join(", "); }
  else if (err.name === "CastError") { status = 400; message = `Invalid ${err.path}`; }
  else if (err.code === 11000) { status = 409; message = "Duplicate value: " + Object.keys(err.keyValue || {}).join(", "); }
  else if (err.name === "MulterError") { status = 400; }
  const operational = err.isOperational || status < 500;
  if (!operational) console.error("UNEXPECTED:", err);
  const prod = process.env.NODE_ENV === "production";
  res.status(status).json({
    success: false, statusCode: status,
    message: operational || !prod ? message : "Internal server error",
    errors: err.errors || [],
    ...(prod ? {} : { stack: err.stack }),
  });
};
