const mongoose = require("mongoose");

const InviteSchema = new mongoose.Schema({
  household: { type: mongoose.Schema.Types.ObjectId, ref: "Household", required: true },
  code: { type: String, required: true, unique: true },
  email: { type: String, default: null }, // optional target email
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  expiresAt: { type: Date, default: null },
  used: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model("Invite", InviteSchema);
