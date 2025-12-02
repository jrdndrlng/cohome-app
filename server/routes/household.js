const express = require("express");
const router = express.Router();

const {
  createHousehold,
  joinHousehold,
  getHousehold,
  leaveHousehold,
  removeMember,
  transferAdmin,
  deleteHousehold,
} = require("../controllers/householdController");

// Middleware
const { protect } = require("../middleware/authMiddleware");
const requireRole = require("../middleware/requireRole");

// ------------------------------------------------------
// Household Routes
// ------------------------------------------------------

// Create a household
router.post("/", protect, createHousehold);

// Join a household
router.post("/join/:id", protect, joinHousehold);

// Get household info
router.get("/", protect, getHousehold);

// Leave household
router.post("/leave", protect, leaveHousehold);

// Remove a member (Admin only)
router.delete(
  "/remove/:memberId",
  protect,
  requireRole("admin"),
  removeMember
);

// Transfer admin role
router.post(
  "/transfer-admin",
  protect,
  requireRole("admin"),
  transferAdmin
);

// Delete household (Admin only)
router.delete(
  "/",
  protect,
  requireRole("admin"),
  deleteHousehold
);

module.exports = router;
