# P2P Chat - Ephemeral Private Conversations

A simple, secure, real-time peer-to-peer chat application with **ephemeral messages**. Messages only exist in memory and are automatically wiped when the last person closes the chat.

## Key Features

✨ **Ephemeral Messages** - Messages exist only in memory, never stored  
🔐 **Secure** - Passwords hashed with bcrypt, JWT authentication  
⚡ **Real-time** - Instant messaging with WebSocket (Socket.io)  
👥 **P2P Conversations** - One-on-one private rooms  
📱 **Responsive** - Works on desktop, tablet, and mobile  
🎯 **Simple** - No framework bloat, just vanilla HTML/CSS/JS  
🚀 **Easy Deploy** - Ready for Railway or any Node.js host  

## The Wipe Rule

Messages are **wiped only when the person who last opened the chat closes their tab**.

**Example:**
- Person A sends a message and closes the chat → messages persist
- Person B opens the chat later, sees the messages, and closes → **wipe triggers, messages gone**
- Person A re-opens later → sees nothing

If Person B closes without reading, messages stay. If Person B reads and then Person A closes, no wipe happens yet. When Person A closes (since A was the last opener), then the wipe triggers.

## Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Frontend** | Vanilla HTML, CSS, JavaScript | No framework overhead |
| **Backend** | Node.js + Express + Socket.io | Event-driven, perfect for real-time |
| **Database** | SQLite (better-sqlite3) | Zero config, single file, scalable later |
| **Auth** | JWT + bcrypt | Secure, stateless |
| **Hosting** | Railway (or any Node.js platform) | Free tier available, easy deploy |

## Project Structure

```
p2p-chat/
├── server/
│   ├── index.js              # Express + Socket.io entry point
│   ├── auth.js               # Login/JWT/password logic
│   ├── rooms.js              # Room management & in-memory store
│   ├── db.js                 # SQLite database setup
│   └── heartbeat.js          # Detect disconnects & cleanup
├── public/
│   ├── index.html            # Login/register page
│   ├── dashboard.html        # Room management
│   ├── chat.html             # Chat room
│   ├── css/
│   │   └── style.css         # All styles
│   └── js/
│       ├── auth.js           # Login logic
│       ├── dashboard.js      # Room management logic
│       └── chat.js           # Chat & Socket.io logic
├── data/
│   └── chat.db               # SQLite database (auto-created)
├── .env                      # Configuration
├── package.json
└── README.md
```

## Installation

### Prerequisites

- Node.js 16+ (get it from [nodejs.org](https://nodejs.org))
- npm (comes with Node.js)

### Step 1: Clone or Download

```bash
git clone <your-repo-url>
cd p2p-chat
```

Or just copy all the files into a folder.

### Step 2: Install Dependencies

```bash
npm install
```

This installs:
- `express` - Web server
- `socket.io` - Real-time messaging
- `better-sqlite3` - Database
- `bcrypt` - Password hashing
- `jsonwebtoken` - Auth tokens
- `dotenv` - Config management
- `nanoid` - Random room tokens

### Step 3: Configure Environment

Edit `.env`:

```env
JWT_SECRET=your-super-secret-key-change-this
NODE_ENV=development
PORT=3000
DATABASE_PATH=./data/chat.db
```

**⚠️ Production:** Change `JWT_SECRET` to a random string:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 4: Start the Server

**Development** (with auto-reload):
```bash
npm run dev
```

**Production:**
```bash
npm start
```

Open http://localhost:3000 in your browser.

## Usage

### Creating an Account

1. Click "Create one" on the login page
2. Enter your email and a password (6+ characters)
3. You're logged in and taken to your dashboard

### Creating a Room

1. On the dashboard, click "+ New Room"
2. Give it a name (e.g., "Chat with Rahul")
3. Click "Create Room"
4. Copy the link and send it to your friend however you want

### Joining a Room

1. Receive the link: `https://yourchat.com/r/x7k2p9`
2. Open it in your browser
3. No login needed — just start chatting

### How Messages Work

- **Both people open the room** → Messages appear in real-time on both sides
- **Person B closes** → Room still has messages
- **Person A closes last** → **Messages automatically wiped** 🔴
- **Either person re-opens later** → Room is empty

### Room Status Indicators

| Status | What It Means |
|--------|---------------|
| ⚪ Empty | No one in the room (or messages just wiped) |
| 🟡 Waiting | You're alone; waiting for the other person |
| 🟢 Both online | Both people have the tab open, real-time chat |
| 🔴 Cleared | Someone just closed; messages being wiped |

You'll see these on both the dashboard (next to room names) and in the chat header.

## API Endpoints

### Authentication

**POST `/api/register`**
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```
Returns: `{ success: true, token: "...", userId: 123 }`

**POST `/api/login`**
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```
Returns: `{ success: true, token: "...", userId: 123, email: "..." }`

**POST `/api/verify`**
```json
{
  "token": "jwt_token_here"
}
```
Returns: `{ success: true, userId: 123, email: "..." }`

### Rooms

**GET `/api/rooms`** (requires auth header)
Returns: `{ rooms: [{ id, token, label, status, ... }] }`

**POST `/api/rooms`** (requires auth header)
```json
{
  "label": "Room name"
}
```
Returns: `{ success: true, token: "x7k2p9", label: "..." }`

**DELETE `/api/rooms/:roomId`** (requires auth header)
Returns: `{ success: true }`

## Socket.io Events

### Client → Server

- **`join_room`** - Join a room with your user ID
- **`send_message`** - Send a message: `{ text: "..." }`
- **`heartbeat`** - Keep connection alive (automatic)
- **`leaving`** - Explicitly leave the room

### Server → Client

- **`load_messages`** - Get all existing messages on join
- **`message`** - New message from someone: `{ sender, text, time }`
- **`user_joined`** - Someone entered the room
- **`user_left`** - Someone exited the room
- **`room_status`** - Status changed: `{ status: "empty|waiting|live|cleared" }`
- **`session_ended`** - Messages wiped, session over
- **`user_disconnected`** - Connection timeout (>2 min no heartbeat)

## Database Schema

### Users Table

```sql
CREATE TABLE users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT UNIQUE NOT NULL,
  password    TEXT NOT NULL,  -- bcrypt hash
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Rooms Table

```sql
CREATE TABLE rooms (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id    INTEGER NOT NULL,
  token       TEXT UNIQUE NOT NULL,  -- e.g., "x7k2p9"
  label       TEXT,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);
```

**Messages:** Not stored in database! They live in server RAM only.

## In-Memory Message Store

```javascript
activeRooms = {
  "x7k2p9": {
    messages: [
      { sender: "A", text: "hey", time: 1703001234 },
      { sender: "B", text: "hi!", time: 1703001256 }
    ],
    sockets: { A: socket, B: socket },
    lastOpener: "B",  // Who opened last
    lastPing: { A: 1703001290, B: 1703001288 },
    connectedUsers: 2
  }
}
```

When last person closes: `delete activeRooms["x7k2p9"]` → messages gone instantly.

## Security

| Concern | Solution |
|---------|----------|
| Password leaks | bcrypt hashing (salted, slow) |
| Auth tokens stolen | HTTP-only cookies (can't access via JS) |
| Room guessing | Cryptographically random tokens (nanoid) |
| Session hijacking | JWT signed with secret key |
| HTTPS | Handled by hosting provider (Railway, etc.) |
| Message leaks | Never persisted to disk or database |

**Not included** (since you said "nothing needs to be highly secured"):
- Rate limiting
- CAPTCHA
- 2FA
- IP whitelisting
- Audit logs

## Deployment to Railway

### Step 1: Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/yourusername/p2p-chat.git
git push -u origin main
```

### Step 2: Create Railway Account

Go to [railway.app](https://railway.app), sign in with GitHub.

### Step 3: New Project

1. Click "New Project" → "Deploy from GitHub"
2. Select your `p2p-chat` repo
3. Railway auto-detects Node.js and `package.json`
4. Click "Deploy"

### Step 4: Set Environment Variables

In Railway dashboard:
1. Go to your project
2. Click "Variables"
3. Add:
   - `JWT_SECRET`: (your secret key)
   - `NODE_ENV`: `production`
   - `PORT`: (Railway auto-assigns, leave blank)

### Step 5: Domain

1. Go to "Domains"
2. Railway assigns a free `.railway.app` domain
3. Or connect your own domain (DNS setup required)

Your app is now live! 🎉

## Troubleshooting

### "Cannot find module 'express'"

Run `npm install` again. Make sure you're in the project folder.

### Database locked error

SQLite can't have multiple writers. If you see this:
- Stop the server
- Delete `data/chat.db`
- Restart the server (it will recreate the DB)

### Messages not appearing

1. Check browser console for errors (F12 → Console)
2. Make sure both people have the same room URL
3. Try refreshing the page
4. Check that Socket.io connected (look for "Socket connected" in browser console)

### "Room not found"

The room token might be wrong or the room was deleted. Check the URL.

### Port already in use

If port 3000 is taken:
```bash
PORT=3001 npm start
```

Or kill the process using port 3000:
```bash
# Mac/Linux
lsof -i :3000 | grep LISTEN | awk '{print $2}' | xargs kill -9

# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

## Performance Notes

- **Room capacity:** Tested with 2 people (designed for P2P). Adding more is possible but not recommended.
- **Message history:** Limited to server RAM. With 1000 messages × 100 rooms, that's ~100KB.
- **Scaling:** If you outgrow SQLite, migrate to PostgreSQL (the `db.js` queries use standard SQL).

## Future Enhancements

- [ ] Direct file sharing
- [ ] Room time limit (auto-close after 24h)
- [ ] Custom room passwords
- [ ] Message search
- [ ] User presence (typing indicator)
- [ ] OAuth2 login (Google, GitHub)
- [ ] Dark mode
- [ ] Multiple languages
- [ ] Message encryption

## License

MIT - Use it however you want!

## Questions?

If something breaks or is confusing:
1. Check the browser console (F12 → Console tab)
2. Check server logs in the terminal
3. Review this README
4. Check the code comments

Good luck! 🚀
