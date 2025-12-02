const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const { addItem, listItems, updateItem, deleteItem } = require("../controllers/inventoryController");

router.post("/add", protect, addItem);
router.get("/", protect, listItems);
router.put("/:id", protect, updateItem);
router.delete("/:id", protect, deleteItem);

module.exports = router;
