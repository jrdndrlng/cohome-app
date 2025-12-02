const Invite = require("../models/Invite");
const Household = require("../models/Household");
const User = require("../models/User");
const generateInviteCode = require("../utils/generateinviteCode");
const sendEmail = require("../utils/sendEmail");
const logActivity = require("../utils/activityLogger"); // or logActivity.js name you used

// create invite (admin only)
const createInvite = async (req, res) => {
  try {
    const { householdId, email, expiresInHours = 72 } = req.body;
    const user = await User.findById(req.user.id);
    const household = await Household.findById(householdId || user.household);

    if (!household) return res.status(404).json({ message: "Household not found" });
    if (String(household.admin) !== req.user.id) return res.status(403).json({ message: "Only admin can create invites" });

    const code = generateInviteCode(8);
    const invite = await Invite.create({
      household: household._id,
      code,
      email: email || null,
      createdBy: req.user.id,
      expiresAt: expiresInHours ? new Date(Date.now() + expiresInHours * 3600000) : null
    });

    // optional: send email
    if (email && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const acceptUrl = `${process.env.FRONTEND_URL || "http://localhost:5173"}/accept-invite/${code}`;
      await sendEmail(email, `${req.user.name} invited you to join ${household.name}`, `Click to join: ${acceptUrl}`, `<p>Click to join: <a href="${acceptUrl}">${acceptUrl}</a></p>`);
    }

    await logActivity(req.user.id, household._id, `Created invite ${code} for ${email || "link"}`);

    res.status(201).json({ message: "Invite created", invite: { code: invite.code, expiresAt: invite.expiresAt } });
  } catch (err) {
    console.error("Create invite error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// accept invite by code (public)
const acceptInvite = async (req, res) => {
  try {
    const { code } = req.params;
    const invite = await Invite.findOne({ code });
    if (!invite) return res.status(404).json({ message: "Invite not found" });
    if (invite.used) return res.status(400).json({ message: "Invite already used" });
    if (invite.expiresAt && new Date() > invite.expiresAt) return res.status(400).json({ message: "Invite expired" });

    // user must be authenticated; we will expect a token
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ message: "Must be logged in to accept invite" });

    const household = await Household.findById(invite.household);
    if (!household) return res.status(404).json({ message: "Household not found" });

    if (!household.members.includes(user._id)) {
      household.members.push(user._id);
      await household.save();
    }

    user.household = household._id;
    await user.save();

    invite.used = true;
    await invite.save();

    await logActivity(user._id, household._id, `${user.name} joined via invite`);

    res.json({ message: "Invite accepted", householdId: household._id });
  } catch (err) {
    console.error("Accept invite error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { createInvite, acceptInvite };
