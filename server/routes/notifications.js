const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const { getNotifications, clearNotifications } = require("../controllers/notificationController");

router.get("/", protect, getNotifications);
router.post("/clear", protect, clearNotifications);

module.exports = router;
