const path = require("path");
const low = require("lowdb");
const FileSync = require("lowdb/adapters/FileSync");

const adapter = new FileSync(path.join(__dirname, "..", "db.json"));
const db = low(adapter);

// Mirrors the USERS / CONNECTIONS / GROUPS / GROUP_MEMBERS / LOCATIONS / NOTES
// tables from the earlier database schema plan, just stored as JSON arrays
// instead of SQL tables. Swap this file for a real Postgres/MySQL layer later
// without touching any of the route files.
db.defaults({
  users: [],
  connections: [], // { id, userId, friendId, status: 'pending' | 'accepted' }
  groups: [], // { id, name, ownerId, inviteCode }
  groupMembers: [], // { id, groupId, userId, role }
  locations: [], // { userId, lat, lng, updatedAt } — one row per user, upserted
  notes: [], // { id, userId, text, imageUrl, createdAt, expiresAt }
}).write();

module.exports = db;