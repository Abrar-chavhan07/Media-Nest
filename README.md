# Media-Nest

A full-stack social media application built with the MERN stack. Media-Nest includes a personalized feed, media posts, likes, comments, follows, bookmarks, notifications, and real-time direct messaging.

> **Project status:** Git-ready portfolio project. The main application flows are implemented; configure MongoDB and Cloudinary credentials to run the full experience. Review the production checklist before deploying publicly.

## Features

- **Authentication:** registration, login, JWT-protected API routes, bcrypt password hashing, and input validation with Zod.
- **Social feed:** create text or image posts, cursor-based feed pagination, infinite scrolling, and optimistic like/bookmark updates.
- **Social graph:** user search, profile pages, follow/unfollow, follower/following counts, and profile editing.
- **Engagement:** comments, likes, bookmarks, and in-app notifications for follows, likes, comments, and direct messages.
- **Real-time chat:** Socket.IO direct messages, online presence across multiple tabs, and typing indicators.
- **Media:** Cloudinary upload streams, image size/type checks, and delivery transformations for responsive media.
- **Backend performance:** MongoDB indexes for feed, profile, comment, notification, and message queries; an aggregation pipeline for feed author lookup and engagement fields; bounded cursor pagination.
- **Interface:** responsive React UI for desktop and mobile.

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, React Router, Axios, Socket.IO Client, Lucide |
| Backend | Node.js, Express, Socket.IO, JWT, bcryptjs, Zod, Multer |
| Database | MongoDB, Mongoose |
| Media storage | Cloudinary |

## Project structure

```text
media-nest/
├── backend/
│   ├── src/
│   │   ├── config/          # MongoDB and Cloudinary setup
│   │   ├── middleware/      # JWT auth, validation, uploads
│   │   ├── models/          # User, Post, Comment, Message, etc.
│   │   ├── routes/          # REST API routes
│   │   ├── utils/           # JWT, notifications, serializers
│   │   ├── app.js
│   │   └── server.js        # HTTP + Socket.IO server
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── api.js
│   │   └── styles.css
│   ├── .env.example
│   └── vite.config.js
├── .gitignore
└── package.json
```

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- MongoDB local instance or MongoDB Atlas database
- Cloudinary account for image uploads (optional for text-only posts)

## Run locally

### 1. Clone and install

```bash
git clone https://github.com/YOUR_USERNAME/media-nest.git
cd media-nest
npm install
```

### 2. Configure the backend

Copy `backend/.env.example` to `backend/.env` and set the values:

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/media_nest
JWT_SECRET=use_a_long_random_secret_at_least_24_characters
JWT_EXPIRES_IN=7d

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Use a long, randomly generated `JWT_SECRET`. Never commit your real `.env` file or Cloudinary credentials.

### 3. Configure the frontend

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

### 4. Start the application

From the project root:

```bash
npm run dev
```

Open **http://localhost:5173**. The API runs on **http://localhost:5000** and its health endpoint is **http://localhost:5000/api/health**.

You can also run each workspace separately:

```bash
npm run dev --workspace @media-nest/backend
npm run dev --workspace @media-nest/frontend
```

### 5. Production frontend build

```bash
npm run build
npm start
```

The build output is generated in `frontend/dist`. Deploy the frontend as a static site and the backend as a Node service. Configure `CLIENT_URL`, `VITE_API_URL`, and `VITE_SOCKET_URL` for your deployed domains.

## REST API overview

All protected routes require an HTTP header:

```http
Authorization: Bearer <JWT>
```

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Create an account | No |
| POST | `/api/auth/login` | Log in | No |
| GET | `/api/auth/me` | Get current user | Yes |
| GET | `/api/users/search?q=...` | Search users | Yes |
| GET | `/api/users/:username` | Get a profile | Yes |
| PATCH | `/api/users/me` | Update own profile | Yes |
| POST | `/api/users/:id/follow` | Follow a user | Yes |
| DELETE | `/api/users/:id/follow` | Unfollow a user | Yes |
| GET | `/api/users/:username/posts` | Get a user's posts | Yes |
| GET | `/api/posts/feed` | Get paginated feed | Yes |
| POST | `/api/posts` | Create post (`multipart/form-data`, optional `image`) | Yes |
| GET | `/api/posts/bookmarks` | Get saved posts | Yes |
| POST | `/api/posts/:id/like` | Toggle like | Yes |
| POST | `/api/posts/:id/bookmark` | Toggle bookmark | Yes |
| GET | `/api/posts/:id/comments` | List comments | Yes |
| POST | `/api/posts/:id/comments` | Add comment | Yes |
| DELETE | `/api/posts/:id` | Delete own post (admin can delete any post) | Yes |
| GET | `/api/notifications` | List notifications and unread count | Yes |
| PATCH | `/api/notifications/read-all` | Mark notifications read | Yes |
| GET | `/api/messages/conversations` | List conversations | Yes |
| POST | `/api/messages/conversations` | Create or return a direct conversation | Yes |
| GET | `/api/messages/conversations/:id` | Load recent messages | Yes |

### Socket.IO events

The client authenticates with `auth: { token: '<JWT>' }` during the Socket.IO handshake.

| Direction | Event | Payload / purpose |
|---|---|---|
| Client → server | `join_conversation` | Conversation ID; server verifies membership |
| Client → server | `send_message` | `{ conversationId, text }`; message is persisted before acknowledgement |
| Client → server | `typing` | `{ conversationId, isTyping }` |
| Server → client | `new_message` | Persisted message for joined conversation members |
| Server → client | `online_users` | Current online user IDs |
| Server → client | `presence_update` | `{ userId, online }` |
| Server → client | `typing` | Typing status from another participant |
| Server → client | `conversation_updated` | Conversation list refresh signal |
| Server → client | `new_notification` | New persisted notification for the recipient |

## Data model

- **User:** identity, hashed password, role, profile information, follower/following references.
- **Post:** author, caption, Cloudinary media reference, likes, bookmarks, comment count.
- **Comment:** post, author, content, timestamps.
- **Notification:** recipient, sender, event type, optional post, read status.
- **Conversation:** two participants and latest message reference.
- **Message:** conversation, sender, text, read-by references.

## Notes and production hardening

- JWTs are stored in browser `localStorage` in this portfolio implementation. For a higher-security production deployment, consider short-lived access tokens with refresh-token rotation in `HttpOnly`, `Secure`, `SameSite` cookies and add a strict Content Security Policy.
- Set a strong `JWT_SECRET`; keep MongoDB and Cloudinary credentials out of Git.
- Configure MongoDB network access and database users with least privilege.
- Add automated integration tests, request logging/monitoring, account recovery, email verification, moderation/reporting, and abuse controls before a public launch.
- The in-app notification count is fetched when the app shell loads. A production version can add live notification delivery and unread-count synchronization over Socket.IO.
- Feed pagination uses a `(createdAt, _id)` cursor, and common access paths are indexed. For very large social graphs, replace the follower arrays with dedicated relationship collections and consider a materialized feed strategy.
- Cloudinary is optional for text-only posts. To use image uploads, provide all three Cloudinary environment variables.

## Upload to GitHub

Create an empty repository on GitHub, then from this project directory run:

```bash
git init
git add .
git commit -m "Build Media-Nest social media platform"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/media-nest.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username. Check `git status` and confirm no `.env` files are staged before pushing.

## License

MIT. See [LICENSE](LICENSE).
