const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Household",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      required: true, 
      enum: [
        "create_household",
        "join_household",
        "leave_household",
        "remove_member",
        "transfer_admin",
        "delete_household",
        "add_chore",
        "complete_chore",
        "add_grocery",
        "update_grocery",
        "add_bill",
        "update_bill"
      ],
    },
    message: { type: String, required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Activity", activitySchema);
