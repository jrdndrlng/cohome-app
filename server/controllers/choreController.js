const Chore = require("../models/Chore");
const User = require("../models/User");

// helper: get user's household id (support both field names)
const getUserHousehold = (user) => user.household || user.householdId || null;

// Create chore (admin or member can create; chore is tied to user's household)
const createChore = async (req, res) => {
  try {
    const { title, description, assignees = [], category, subcategory, dueDate, repeat } = req.body;
    if (!title) return res.status(400).json({ message: "Title is required" });

    const user = await User.findById(req.user.id);
    const householdId = getUserHousehold(user);
    if (!householdId) return res.status(400).json({ message: "User must belong to a household" });

    const chore = await Chore.create({
      title,
      description,
      household: householdId,
      createdBy: req.user.id,
      assignees,
      category,
      subcategory,
      dueDate: dueDate || null,
      repeat: repeat || null,
    });

    res.status(201).json({ message: "Chore created", chore });
  } catch (err) {
    console.error("Create chore error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// List chores for the user's household (optionally filter by assignee / completed)
const listChores = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const householdId = getUserHousehold(user);
    if (!householdId) return res.status(400).json({ message: "User must belong to a household" });

    const { assignee, completed } = req.query;
    const filter = { household: householdId };
    if (assignee) filter.assignees = assignee;
    if (completed === "true") filter.completed = true;
    if (completed === "false") filter.completed = false;

    const chores = await Chore.find(filter).populate("assignees", "name email").sort({ dueDate: 1, createdAt: -1 });
    res.json({ chores });
  } catch (err) {
    console.error("List chores error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Mark chore complete (handles recurring: if repeat set, create next occurrence)
const completeChore = async (req, res) => {
  try {
    const choreId = req.params.id;
    const chore = await Chore.findById(choreId);
    if (!chore) return res.status(404).json({ message: "Chore not found" });

    chore.completed = true;
    chore.lastCompletedAt = new Date();
    await chore.save();

    // if recurring, auto-create next chore occurrence (simple clone with updated dueDate)
    if (chore.repeat) {
      let nextDue = null;
      if (chore.dueDate) {
        const d = new Date(chore.dueDate);
        if (chore.repeat === "daily") d.setDate(d.getDate() + 1);
        if (chore.repeat === "weekly") d.setDate(d.getDate() + 7);
        if (chore.repeat === "monthly") d.setMonth(d.getMonth() + 1);
        nextDue = d;
      } else {
        // if no dueDate, set next due to now + frequency
        const d = new Date();
        if (chore.repeat === "daily") d.setDate(d.getDate() + 1);
        if (chore.repeat === "weekly") d.setDate(d.getDate() + 7);
        if (chore.repeat === "monthly") d.setMonth(d.getMonth() + 1);
        nextDue = d;
      }

      // create new chore occurrence with same data but completed=false
      const newChore = await Chore.create({
        title: chore.title,
        description: chore.description,
        household: chore.household,
        createdBy: chore.createdBy,
        assignees: chore.assignees,
        category: chore.category,
        subcategory: chore.subcategory,
        dueDate: nextDue,
        repeat: chore.repeat,
      });

      return res.json({ message: "Chore completed; next occurrence created", chore, nextChore: newChore });
    }

    res.json({ message: "Chore completed", chore });
  } catch (err) {
    console.error("Complete chore error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update chore (title, description, assignees, dueDate, repeat, category)
const updateChore = async (req, res) => {
  try {
    const choreId = req.params.id;
    const updates = req.body;

    const chore = await Chore.findByIdAndUpdate(choreId, updates, { new: true });
    if (!chore) return res.status(404).json({ message: "Chore not found" });

    res.json({ message: "Chore updated", chore });
  } catch (err) {
    console.error("Update chore error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete chore
const deleteChore = async (req, res) => {
  try {
    const choreId = req.params.id;
    const chore = await Chore.findByIdAndDelete(choreId);
    if (!chore) return res.status(404).json({ message: "Chore not found" });

    res.json({ message: "Chore deleted" });
  } catch (err) {
    console.error("Delete chore error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  createChore,
  listChores,
  completeChore,
  updateChore,
  deleteChore,
};
