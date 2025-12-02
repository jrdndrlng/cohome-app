const notifications = require("../utils/notifications");

const getNotifications = (req, res) => {
  try {
    const arr = notifications.getNotifications(req.user.id);
    res.json({ notifications: arr });
  } catch (err) {
    console.error("Get notifications error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

const clearNotifications = (req, res) => {
  try {
    notifications.clearNotifications(req.user.id);
    res.json({ message: "Cleared" });
  } catch (err) {
    console.error("Clear notifications error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { getNotifications, clearNotifications };
