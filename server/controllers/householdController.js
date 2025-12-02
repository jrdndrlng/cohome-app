const Household = require("../models/Household");
const User = require("../models/User");
const Activity = require("../models/Activity");
const logActivity = require("../utils/activityLogger");

// ----------------------------------------------------
// Create Household
// ----------------------------------------------------
const createHousehold = async (req, res) => {
  try {
    const { name } = req.body;

    if (!name)
      return res.status(400).json({ message: "Household name is required" });

    const household = await Household.create({
      name,
      admin: req.user.id,
      members: [req.user.id],
    });

    await User.findByIdAndUpdate(req.user.id, {
      household: household._id,
    });

    await logActivity(
      household._id,
      req.user.id,
      "create_household",
      `${req.user.name} created the household "${name}".`
    );

    res.status(201).json({ message: "Household created", household });
  } catch (error) {
    console.error("Create household error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ----------------------------------------------------
// Join Household
// ----------------------------------------------------
const joinHousehold = async (req, res) => {
  try {
    const householdId = req.params.id;
    const household = await Household.findById(householdId);

    if (!household)
      return res.status(404).json({ message: "Household not found" });

    if (!household.members.includes(req.user.id)) {
      household.members.push(req.user.id);
      await household.save();
    }

    await User.findByIdAndUpdate(req.user.id, {
      household: household._id,
    });

    await logActivity(
      household._id,
      req.user.id,
      "join_household",
      `${req.user.name} joined the household.`
    );

    res.status(200).json({ message: "Joined household", household });
  } catch (error) {
    console.error("Join household error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ----------------------------------------------------
// Household Overview (Dashboard)
// ----------------------------------------------------
const getHousehold = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user.household)
      return res
        .status(400)
        .json({ message: "User is not part of a household" });

    const household = await Household.findById(user.household)
      .populate("members", "name email")
      .populate("admin", "name email");

    const activity = await Activity.find({ household: household._id })
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .limit(25);

    res.status(200).json({
      household,
      activity,
      chores: [], // to be added later
      groceries: [], // to be added later
      bills: [], // later
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ----------------------------------------------------
// Get Members Only
// ----------------------------------------------------
const getMembers = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user.household)
      return res.status(400).json({ message: "Not in household" });

    const household = await Household.findById(user.household).populate(
      "members",
      "name email"
    );

    res.status(200).json(household.members);
  } catch (error) {
    console.error("Members error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ----------------------------------------------------
// Get Activity Log
// ----------------------------------------------------
const getActivity = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    const activity = await Activity.find({ household: user.household })
      .populate("user", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(activity);
  } catch (error) {
    console.error("Activity error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ----------------------------------------------------
// Leave Household
// ----------------------------------------------------
const leaveHousehold = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const household = await Household.findById(user.household);

    if (!household)
      return res.status(404).json({ message: "Household not found" });

    if (String(household.admin) === req.user.id)
      return res.status(403).json({
        message: "Admin must transfer ownership before leaving",
      });

    household.members = household.members.filter(
      (m) => String(m) !== req.user.id
    );

    await household.save();

    user.household = null;
    await user.save();

    await logActivity(
      household._id,
      req.user.id,
      "leave_household",
      `${req.user.name} left the household.`
    );

    res.status(200).json({ message: "Left household" });
  } catch (error) {
    console.error("Leave error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ----------------------------------------------------
// Remove Member (Admin Only)
// ----------------------------------------------------
const removeMember = async (req, res) => {
  try {
    const { memberId } = req.params;

    const user = await User.findById(req.user.id);
    const household = await Household.findById(user.household);

    if (String(household.admin) !== req.user.id)
      return res.status(403).json({ message: "Only admin can remove members" });

    if (!household.members.includes(memberId))
      return res.status(404).json({ message: "User not in household" });

    household.members = household.members.filter(
      (m) => String(m) !== memberId
    );
    await household.save();

    await User.findByIdAndUpdate(memberId, { household: null });

    await logActivity(
      household._id,
      req.user.id,
      "remove_member",
      `${req.user.name} removed a member from the household.`
    );

    res.status(200).json({ message: "Member removed" });
  } catch (error) {
    console.error("Remove member error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ----------------------------------------------------
// Transfer Admin Role
// ----------------------------------------------------
const transferAdmin = async (req, res) => {
  try {
    const { newAdminId } = req.body;

    const user = await User.findById(req.user.id);
    const household = await Household.findById(user.household);

    if (String(household.admin) !== req.user.id)
      return res.status(403).json({ message: "Only admin can transfer role" });

    if (!household.members.includes(newAdminId))
      return res
        .status(400)
        .json({ message: "New admin must be a member" });

    household.admin = newAdminId;
    await household.save();

    await logActivity(
      household._id,
      req.user.id,
      "transfer_admin",
      `${req.user.name} transferred admin role.`
    );

    res.status(200).json({ message: "Admin transferred" });
  } catch (error) {
    console.error("Transfer error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ----------------------------------------------------
// Delete Household (Admin Only)
// ----------------------------------------------------
const deleteHousehold = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const household = await Household.findById(user.household);

    if (String(household.admin) !== req.user.id)
      return res.status(403).json({ message: "Only admin can delete" });

    await User.updateMany(
      { _id: { $in: household.members } },
      { household: null }
    );

    await logActivity(
      household._id,
      req.user.id,
      "delete_household",
      `${req.user.name} deleted the household.`
    );

    await household.deleteOne();

    res.status(200).json({ message: "Household deleted" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  createHousehold,
  joinHousehold,
  getHousehold,
  getMembers,
  getActivity,
  leaveHousehold,
  removeMember,
  transferAdmin,
  deleteHousehold,
};
