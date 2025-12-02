const InventoryItem = require("../models/InventoryItem");
const User = require("../models/User");
const logActivity = require("../utils/activityLogger"); // adjust name

const getUserHousehold = (user) => user.household || user.householdId || null;

const addItem = async (req, res) => {
  try {
    const { name, description, quantity = 1, location = null, images = [] } = req.body;
    if (!name) return res.status(400).json({ message: "Name required" });

    const user = await User.findById(req.user.id);
    const householdId = getUserHousehold(user);
    if (!householdId) return res.status(400).json({ message: "Join a household first" });

    const item = await InventoryItem.create({
      household: householdId,
      name,
      description,
      quantity,
      location,
      addedBy: req.user.id,
      images
    });

    await logActivity(req.user.id, householdId, `Added inventory item: ${name}`);

    res.status(201).json({ message: "Item added", item });
  } catch (err) {
    console.error("Add inventory error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

const listItems = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const householdId = getUserHousehold(user);
    if (!householdId) return res.status(400).json({ message: "Join a household" });

    const items = await InventoryItem.find({ household: householdId }).sort({ createdAt: -1 });
    res.json({ items });
  } catch (err) {
    console.error("List inventory error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

const updateItem = async (req, res) => {
  try {
    const item = await InventoryItem.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!item) return res.status(404).json({ message: "Item not found" });
    res.json({ message: "Item updated", item });
  } catch (err) {
    console.error("Update inventory error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

const deleteItem = async (req, res) => {
  try {
    const item = await InventoryItem.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "Not found" });
    res.json({ message: "Deleted" });
  } catch (err) {
    console.error("Delete inventory error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { addItem, listItems, updateItem, deleteItem };
