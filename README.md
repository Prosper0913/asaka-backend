# asaka backend

A small Express + Socket.io API backing the app. Uses a JSON file (`db.json`,
created automatically on first run) instead of a real database for now — see
the note in `src/db.js` about swapping it for MySQL/Postgres later.

## Setup

```bash
cd asaka-backend
npm install
copy .env.example .env
```

Open `.env` and set `JWT_SECRET` to any random string.

```bash
npm start
```

You should see `asaka backend listening on http://0.0.0.0:4000`.

**Test it's alive** — open `http://localhost:4000/api/health` in a browser,
you should see `{"ok":true}`.

## Connecting the RN app to this

Your phone can't reach `localhost` on your laptop — it needs your laptop's
actual local network IP. Find it with:

```bash
ipconfig
```

Look for "IPv4 Address" under your active Wi-Fi adapter (something like
`192.168.1.42`). In the app, point API calls at
`http://192.168.1.42:4000/api/...` instead of `localhost`. Both devices need
to be on the same Wi-Fi network.

## API reference

All routes except register/login require a header:
`Authorization: Bearer <token>` (the token you get back from login/register).

### Auth
- `POST /api/auth/register` — `{ name, email, password }` → `{ token, user }`
- `POST /api/auth/login` — `{ email, password }` → `{ token, user }`

### Friends
- `GET /api/friends` — accepted friends + their current location
- `GET /api/friends/requests` — incoming pending requests
- `POST /api/friends/request` — `{ email }` — send a request
- `POST /api/friends/:connectionId/accept`
- `POST /api/friends/:connectionId/decline`

### Groups
- `GET /api/groups` — your groups, each with members + their locations
- `POST /api/groups` — `{ name }` → creates a group, you become the owner
- `POST /api/groups/join` — `{ inviteCode }`

### Notes
- `POST /api/notes` — multipart form: `text` (required), `image` (optional
  file), `expiresInHours` (optional, default 24)
- `GET /api/notes/feed` — your notes + friends' + group members', unexpired

### Locations
- `POST /api/locations` — `{ lat, lng }` — updates your current location and
  pushes it live over the socket to friends/group members watching you

### Realtime
Connect a socket with your token:
```js
import { io } from "socket.io-client";
const socket = io("http://192.168.1.42:4000", { auth: { token } });
socket.on("location:update", (loc) => { /* { userId, lat, lng, updatedAt } */ });
```

## Quick manual test with curl

```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Jah\",\"email\":\"jah@example.com\",\"password\":\"testpass123\"}"
```

Copy the `token` from the response, then:

```bash
curl http://localhost:4000/api/friends -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

Should return `{"friends":[]}` — an empty list, since this is a fresh
account with no connections yet.


## TOKENS
C:\Users\dance>curl -X POST http://localhost:4000/api/auth/register -H "Content-Type: application/json" -d "{\"name\":\"Jah\",\"email\":\"jah@example.com\",\"password\":\"testpass123\"}"
{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJmNDk0MDUxYS05ZDc3LTQyZmYtOTg5OS1mNTk0MTZiZmEyYWQiLCJpYXQiOjE3ODQ3NDkwMDcsImV4cCI6MTc4NzM0MTAwN30.jbb2DNoB1xKBwIE7vJIJCbJ8rEYAaq_DDaCgMnJ0Lr0","user":{"id":"f494051a-9d77-42ff-9899-f59416bfa2ad","name":"Jah","email":"jah@example.com","avatarUrl":null}}  

eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJmNDk0MDUxYS05ZDc3LTQyZmYtOTg5OS1mNTk0MTZiZmEyYWQiLCJpYXQiOjE3ODQ3NDkwMDcsImV4cCI6MTc4NzM0MTAwN30.jbb2DNoB1xKBwIE7vJIJCbJ8rEYAaq_DDaCgMnJ0Lr0

curl http://localhost:4000/api/friends -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJmNDk0MDUxYS05ZDc3LTQyZmYtOTg5OS1mNTk0MTZiZmEyYWQiLCJpYXQiOjE3ODQ3NDkwMDcsImV4cCI6MTc4NzM0MTAwN30.jbb2DNoB1xKBwIE7vJIJCbJ8rEYAaq_DDaCgMnJ0Lr0"