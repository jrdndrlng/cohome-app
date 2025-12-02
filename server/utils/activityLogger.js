// utils/activityLogger.js
const Activity = require("../models/Activity");

async function logActivity(userId, householdId, message) {
  try {
    await Activity.create({
      user: userId,
      household: householdId,
      message,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error("Activity log failed:", err);
  }
}

module.exports = logActivity;
