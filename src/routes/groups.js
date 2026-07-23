const express = require("express");
const { v4: uuid } = require("uuid");

const db = require("../db");
const requireAuth = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

function publicUser(u) {
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, avatarUrl: u.avatarUrl || null };
}

function currentLocation(userId) {
  return db.get("locations").find({ userId }).value() || null;
}

function generateInviteCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

// Groups the current user belongs to, with each member's public info + location
router.get("/", (req, res) => {
  const myMemberships = db.get("groupMembers").filter({ userId: req.userId }).value();
  const groups = myMemberships.map((m) => {
    const group = db.get("groups").find({ id: m.groupId }).value();
    const members = db
      .get("groupMembers")
      .filter({ groupId: group.id })
      .value()
      .map((gm) => ({
        role: gm.role,
        user: publicUser(db.get("users").find({ id: gm.userId }).value()),
        location: currentLocation(gm.userId),
      }));
    return { ...group, members };
  });
  res.json({ groups });
});

router.post("/", (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "name is required" });

  const group = { id: uuid(), name, ownerId: req.userId, inviteCode: generateInviteCode() };
  db.get("groups").push(group).write();
  db.get("groupMembers").push({ id: uuid(), groupId: group.id, userId: req.userId, role: "owner" }).write();

  res.status(201).json({ group });
});

router.post("/join", (req, res) => {
  const { inviteCode } = req.body;
  const group = db.get("groups").find({ inviteCode }).value();
  if (!group) return res.status(404).json({ error: "No group found with that invite code" });

  const already = db.get("groupMembers").find({ groupId: group.id, userId: req.userId }).value();
  if (already) return res.status(409).json({ error: "You're already in this group" });

  db.get("groupMembers").push({ id: uuid(), groupId: group.id, userId: req.userId, role: "member" }).write();
  res.status(201).json({ group });
});

module.exports = router;