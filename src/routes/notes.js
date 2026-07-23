const express = require("express");
const multer = require("multer");
const path = require("path");
const { v4: uuid } = require("uuid");

const db = require("../db");
const requireAuth = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, "..", "..", "uploads"),
    filename: (req, file, cb) => cb(null, `${uuid()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB
});

function publicUser(u) {
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, avatarUrl: u.avatarUrl || null };
}

function visibleUserIds(userId) {
  const ids = new Set([userId]);
  db.get("connections")
    .filter((c) => c.status === "accepted" && (c.userId === userId || c.friendId === userId))
    .value()
    .forEach((c) => ids.add(c.userId === userId ? c.friendId : c.userId));

  const myGroupIds = db.get("groupMembers").filter({ userId }).map("groupId").value();
  myGroupIds.forEach((groupId) => {
    db.get("groupMembers").filter({ groupId }).map("userId").value().forEach((id) => ids.add(id));
  });

  return ids;
}

router.post("/", upload.single("image"), (req, res) => {
  const { text, expiresInHours } = req.body;
  if (!text) return res.status(400).json({ error: "text is required" });

  const hours = Number(expiresInHours) > 0 ? Number(expiresInHours) : 24;
  const note = {
    id: uuid(),
    userId: req.userId,
    text,
    imageUrl: req.file ? `/uploads/${req.file.filename}` : null,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + hours * 60 * 60 * 1000).toISOString(),
  };
  db.get("notes").push(note).write();
  res.status(201).json({ note });
});

router.get("/feed", (req, res) => {
  const ids = visibleUserIds(req.userId);
  const now = Date.now();

  const notes = db
    .get("notes")
    .filter((n) => ids.has(n.userId) && new Date(n.expiresAt).getTime() > now)
    .sortBy((n) => -new Date(n.createdAt).getTime())
    .value()
    .map((n) => ({ ...n, user: publicUser(db.get("users").find({ id: n.userId }).value()) }));

  res.json({ notes });
});

module.exports = router;