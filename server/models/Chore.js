const mongoose = require("mongoose");

const ChoreSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },

    // link to household
    household: { type: mongoose.Schema.Types.ObjectId, ref: "Household", required: true },

    // who created the chore
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // one or more assignees
    assignees: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    category: { type: String, default: null },
    subcategory: { type: String, default: null },

    // due date (optional)
    dueDate: { type: Date, default: null },

    // recurring: null | daily | weekly | monthly
    repeat: { type: String, enum: [null, "daily", "weekly", "monthly"], default: null },

    // for recurring bookkeeping
    lastCompletedAt: { type: Date, default: null },

    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Chore", ChoreSchema);
