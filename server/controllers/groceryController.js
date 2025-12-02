const GroceryItem = require("../models/GroceryItem");
const User = require("../models/User");

// helper to get household
const getUserHousehold = (user) => user.household || user.householdId || null;

// Add grocery item
const addItem = async (req, res) => {
  try {
    const { name, quantity, category, assignedTo = null } = req.body;
    if (!name) return res.status(400).json({ message: "Name is required" });

    const user = await User.findById(req.user.id);
    const householdId = getUserHousehold(user);
    if (!householdId) return res.status(400).json({ message: "User must belong to a household" });

    const item = await GroceryItem.create({
      name,
      household: householdId,
      addedBy: req.user.id,
      assignedTo,
      quantity: quantity || "1",
      category: category || null,
    });

    res.status(201).json({ message: "Item added", item });
  } catch (err) {
    console.error("Add grocery item error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// List grocery items for household
const listItems = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const householdId = getUserHousehold(user);
    if (!householdId) return res.status(400).json({ message: "User must belong to a household" });

    const items = await GroceryItem.find({ household: householdId }).populate("assignedTo", "name email").sort({ createdAt: -1 });
    res.json({ items });
  } catch (err) {
    console.error("List grocery items error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Toggle bought
const toggleBought = async (req, res) => {
  try {
    const id = req.params.id;
    const item = await GroceryItem.findById(id);
    if (!item) return res.status(404).json({ message: "Item not found" });

    item.bought = !item.bought;
    await item.save();

    res.json({ message: "Item updated", item });
  } catch (err) {
    console.error("Toggle bought error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Remove item
const removeItem = async (req, res) => {
  try {
    const id = req.params.id;
    const item = await GroceryItem.findByIdAndDelete(id);
    if (!item) return res.status(404).json({ message: "Item not found" });
    res.json({ message: "Item removed" });
  } catch (err) {
    console.error("Remove item error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  addItem,
  listItems,
  toggleBought,
  removeItem,
};
