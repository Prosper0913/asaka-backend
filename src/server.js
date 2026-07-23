require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const authRoutes = require("./routes/auth");
const friendsRoutes = require("./routes/friends");
const groupsRoutes = require("./routes/groups");
const notesRoutes = require("./routes/notes");
const locationsRoutes = require("./routes/locations");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/friends", friendsRoutes);
app.use("/api/groups", groupsRoutes);
app.use("/api/notes", notesRoutes);
app.use("/api/locations", locationsRoutes);

app.get("/api/health", (req, res) => res.json({ ok: true }));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.set("io", io); // so route handlers can emit through req.app.get("io")

// Client connects with: io(url, { auth: { token } })
// and gets placed into a private room so we can target location updates at them.
io.use((socket, next) => {
  try {
    const { token } = socket.handshake.auth || {};
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = payload.userId;
    next();
  } catch (err) {
    next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.join(`user:${socket.userId}`);
  socket.on("disconnect", () => {});
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`asaka backend listening on http://0.0.0.0:${PORT}`);
});