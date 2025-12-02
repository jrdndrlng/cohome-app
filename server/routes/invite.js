const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { createInvite, acceptInvite } = require("../controllers/inviteController");

// Admin creates invite
router.post("/create", protect, createInvite);

// Accept invite (user must be logged in)
router.post("/accept/:code", protect, acceptInvite);

module.exports = router;

