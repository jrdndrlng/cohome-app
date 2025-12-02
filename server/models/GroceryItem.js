const mongoose = require("mongoose");

const GrocerySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    household: { type: mongoose.Schema.Types.ObjectId, ref: "Household", required: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    quantity: { type: String, default: "1" },
    category: { type: String, default: null },
    bought: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("GroceryItem", GrocerySchema);
