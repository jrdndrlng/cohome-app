const mongoose = require("mongoose");

const InventorySchema = new mongoose.Schema({
  household: { type: mongoose.Schema.Types.ObjectId, ref: "Household", required: true },
  name: { type: String, required: true },
  description: { type: String, default: "" },
  quantity: { type: Number, default: 1 },
  location: { type: String, default: null },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  images: [{ type: String }] // optional paths/urls
}, { timestamps: true });

module.exports = mongoose.model("InventoryItem", InventorySchema);
