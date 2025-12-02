const express = require("express");
const router = express.Router();
const {
  createChore,
  listChores,
  completeChore,
  updateChore,
  deleteChore,
} = require("../controllers/choreController");

const { protect } = require("../middleware/authMiddleware");

// Create chore
router.post("/create", protect, createChore);

// List chores (optional query params: assignee, completed=true/false)
router.get("/", protect, listChores);

// Complete a chore
router.post("/complete/:id", protect, completeChore);

// Update chore
router.put("/:id", protect, updateChore);

// Delete chore
router.delete("/:id", protect, deleteChore);

module.exports = router;
