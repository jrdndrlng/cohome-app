const express = require("express");
const router = express.Router();
const { addItem, listItems, toggleBought, removeItem } = require("../controllers/groceryController");
const { protect } = require("../middleware/authMiddleware");

// Add item
router.post("/add", protect, addItem);

// List items
router.get("/", protect, listItems);

// Toggle bought
router.post("/toggle/:id", protect, toggleBought);

// Remove item
router.delete("/:id", protect, removeItem);

module.exports = router;
