// utils/notifications.js
let notifications = {};

function sendNotification(userId, message) {
  if (!notifications[userId]) {
    notifications[userId] = [];
  }

  notifications[userId].push({
    message,
    timestamp: new Date(),
  });

  console.log("Notification sent to", userId, ":", message);
}

function getNotifications(userId) {
  return notifications[userId] || [];
}

function clearNotifications(userId) {
  notifications[userId] = [];
}

module.exports = {
  sendNotification,
  getNotifications,
  clearNotifications,
};
