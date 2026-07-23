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

// Accepted friends, each with their current location attached (or null if never shared)
router.get("/", (req, res) => {
  const accepted = db
    .get("connections")
    .filter(
      (c) => c.status === "accepted" && (c.userId === req.userId || c.friendId === req.userId)
    )
    .value();

  const friends = accepted.map((c) => {
    const otherId = c.userId === req.userId ? c.friendId : c.userId;
    const other = db.get("users").find({ id: otherId }).value();
    return { connectionId: c.id, user: publicUser(other), location: currentLocation(otherId) };
  });

  res.json({ friends });
});

// Incoming requests waiting on this user to accept/decline
router.get("/requests", (req, res) => {
  const incoming = db
    .get("connections")
    .filter({ friendId: req.userId, status: "pending" })
    .value();

  const requests = incoming.map((c) => ({
    connectionId: c.id,
    from: publicUser(db.get("users").find({ id: c.userId }).value()),
  }));

  res.json({ requests });
});

// Send a friend request by email
router.post("/request", (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "email is required" });

  const target = db.get("users").find({ email }).value();
  if (!target) return res.status(404).json({ error: "No user found with that email" });
  if (target.id === req.userId) return res.status(400).json({ error: "You can't add yourself" });

  const existing = db
    .get("connections")
    .find(
      (c) =>
        (c.userId === req.userId && c.friendId === target.id) ||
        (c.userId === target.id && c.friendId === req.userId)
    )
    .value();
  if (existing) return res.status(409).json({ error: "A connection already exists with this user" });

  const connection = { id: uuid(), userId: req.userId, friendId: target.id, status: "pending" };
  db.get("connections").push(connection).write();
  res.status(201).json({ connection });
});

router.post("/:connectionId/accept", (req, res) => {
  const conn = db.get("connections").find({ id: req.params.connectionId, friendId: req.userId }).value();
  if (!conn) return res.status(404).json({ error: "Request not found" });

  db.get("connections").find({ id: conn.id }).assign({ status: "accepted" }).write();
  res.json({ ok: true });
});

router.post("/:connectionId/decline", (req, res) => {
  const conn = db.get("connections").find({ id: req.params.connectionId, friendId: req.userId }).value();
  if (!conn) return res.status(404).json({ error: "Request not found" });

  db.get("connections").remove({ id: conn.id }).write();
  res.json({ ok: true });
});

module.exports = router;