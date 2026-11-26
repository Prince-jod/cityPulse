const multer = require("multer");
const ApiError = require("../utils/ApiError");
const cloudinary = require("../config/cloudinary");
const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) =>
    ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)
      ? cb(null, true)
      : cb(new ApiError(400, "Only JPEG, PNG or WEBP images are allowed")),
});
const toCloudinary = (buffer) =>
  new Promise((resolve, reject) =>
    cloudinary.uploader.upload_stream({ folder: "citypulse" }, (err, r) => (err ? reject(err) : resolve(r.secure_url))).end(buffer)
  );
const processImages = async (req, res, next) => {
  try {
    req.imageUrls = process.env.CLOUDINARY_CLOUD_NAME ? await Promise.all((req.files || []).map((f) => toCloudinary(f.buffer))) : [];
    next();
  } catch (e) { next(e); }
};
module.exports = { upload: uploader.array("images", 4), processImages };
