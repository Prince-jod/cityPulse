const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true }, // unique index: login lookup + no duplicates
    password: { type: String, required: true, minlength: 8, select: false },
    role: { type: String, enum: ["citizen", "authority", "team"], default: "citizen" },
    isAvailable: { type: Boolean, default: true }, // meaningful for role=team
    resetPasswordToken: { type: String, select: false },   // stores only the HASH of the reset token
    resetPasswordExpires: { type: Date, select: false },
    passwordChangedAt: { type: Date },                     // old login tokens stop working after this time
  },
  { timestamps: true }
);
userSchema.index({ role: 1, isAvailable: 1 });
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
  next();
});
userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};
module.exports = mongoose.model("User", userSchema);
