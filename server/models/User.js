const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },

    householdId: { type: String, default: null }, // which home they belong to
    role: { type: String, default: "member" },     // "admin" or "member"
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", UserSchema);
