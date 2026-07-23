const express = require("express");

const db = require("../db");
const requireAuth = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

function connectedFriendIds(userId) {
  const ids = new Set();
  db.get("connections")
    .filter((c) => c.status === "accepted" && (c.userId === userId || c.friendId === userId))
    .value()
    .forEach((c) => ids.add(c.userId === userId ? c.friendId : c.userId));
  return [...ids];
}

function fellowGroupMemberIds(userId) {
  const ids = new Set();
  const myGroupIds = db.get("groupMembers").filter({ userId }).map("groupId").value();
  myGroupIds.forEach((groupId) => {
    db.get("groupMembers")
      .filter({ groupId })
      .map("userId")
      .value()
      .forEach((id) => id !== userId && ids.add(id));
  });
  return [...ids];
}

router.post("/", (req, res) => {
  const { lat, lng } = req.body;
  if (typeof lat !== "number" || typeof lng !== "number") {
    return res.status(400).json({ error: "lat and lng must both be numbers" });
  }

  const record = { userId: req.userId, lat, lng, updatedAt: new Date().toISOString() };
  const existing = db.get("locations").find({ userId: req.userId }).value();
  if (existing) {
    db.get("locations").find({ userId: req.userId }).assign(record).write();
  } else {
    db.get("locations").push(record).write();
  }

  // Push the update live to anyone who's allowed to see this user's location
  const io = req.app.get("io");
  const viewerIds = [...connectedFriendIds(req.userId), ...fellowGroupMemberIds(req.userId)];
  viewerIds.forEach((viewerId) => {
    io.to(`user:${viewerId}`).emit("location:update", record);
  });

  res.json({ location: record });
});

module.exports = router;