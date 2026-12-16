# Learning Log

A multi-user learning platform that uses one shared Telegram bot for fast capture and a private web dashboard for folders, study history, media, and spaced revision.

## User experience

```text
Create a website account
          ↓
Click Connect Telegram
          ↓
Open the one-time Telegram link and press Start
          ↓
Create or select a study folder in the shared bot
          ↓
Send text, video, MP3, audio, or voice notes
          ↓
Review private entries and revision dates on the website
```

Users do not create BotFather bots, clone GitHub, or configure environment variables. The platform owner operates one shared bot. Every Telegram account is linked to one website account, and all database operations are scoped to that user's ID.

## Architecture

```text
Telegram users ──► Shared Telegram bot ──► Vercel webhook
                                                   │
Website users ──► Next.js authentication ──────────┤
                                                   ▼
                                            MongoDB Atlas
                                      users / sessions / topics
                                      entries / revisions / links
```

MongoDB collections:

- `users`: account credentials and linked Telegram ID
- `sessions`: hashed, expiring website sessions
- `telegram_link_codes`: single-use account-linking codes that expire after 10 minutes
- `topics`: user-owned folder paths
- `user_settings`: each user's active Telegram folder
- `learning_entries`: user-owned text, media, learned dates, and revisions
- `friendships`: pending and accepted opt-in social relationships

## Features

- Username/password registration and login
- Passwords hashed with scrypt and unique salts
- Random sessions stored as hashes with 30-day expiry
- One shared Telegram bot for all users
- One-time Telegram account linking
- User-isolated folders and learning entries
- Optional social mode with username discovery and friend requests
- Accepted friends can view learning text, topics, and learned dates
- Solo mode keeps an account undiscoverable and its logs private
- Text, video, MP3, audio, and voice-note capture
- Folder filtering and learned dates
- Revision schedule at 1, 3, 7, 14, and 30 days
- Protected media and revision routes that verify entry ownership

## Telegram commands

After connecting Telegram from the website:

```text
/newfolder Computing / Database
/topics
/folders
/topic
/today
/week
/help
```

- `/newfolder Computing / Database` creates a hierarchical path and makes it active.
- `/topics` and `/folders` show buttons for choosing an existing folder.
- `/topic` displays the active folder.
- Normal messages and media are saved to the active folder.
- Entries are stored under `Unfiled` until a folder is chosen.

## Solo and social modes

Every new account starts in **solo mode**:

- The username does not appear in search.
- Other users cannot send friend requests.
- Learning logs cannot be viewed by other accounts.
- Telegram capture, folders, revision, and the dashboard continue working normally.

Social features are optional. A user can open **Friends** and select **Enable social mode**. They can then:

1. Search discoverable usernames.
2. Send or receive friend requests.
3. Accept or decline each request.
4. Open an accepted friend's learning activity.
5. Remove a friend at any time.
6. Return to solo mode at any time.

Friend visibility is intentionally limited:

- Both people must have social mode enabled.
- The friendship must be accepted.
- Friends see learning text, topic, and learned date.
- Telegram media remains private to its owner.
- Passwords, Telegram IDs, revision records, and account settings are never shared.

The `friendships` collection uses a unique pair key to prevent duplicate relationships.

## Platform-owner setup

### 1. Create the shared Telegram bot

1. Open the verified `@BotFather` account in Telegram.
2. Send `/newbot`.
3. Choose the platform bot's display name and a unique username ending in `bot`.
4. Copy the token and keep it private.

Users of the platform do not repeat this step.

### 2. Create MongoDB Atlas

1. Create a free M0 cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Create a database user and save its credentials.
3. Add `0.0.0.0/0` to the Atlas IP Access List so Vercel's changing outbound IPs can connect.
4. Select **Connect → Drivers → Node.js** and copy the connection string.
5. Replace `<db_password>` with the database user's password.

Collections and indexes are created automatically. Do not manually create headers or tables.

### 3. Configure local development

Copy the environment template:

```bash
cp .env.example .env.local
```

Provide these four platform variables:

```env
MONGODB_URI=mongodb+srv://DATABASE_USER:DATABASE_PASSWORD@CLUSTER.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=learning_log
TELEGRAM_BOT_TOKEN=TOKEN_FROM_BOTFATHER
TELEGRAM_WEBHOOK_SECRET=A_LONG_RANDOM_SECRET
```

`.env.local` is ignored by Git and must never be uploaded. `.env.example` contains only safe placeholders.

Run locally:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, and test the website. Telegram webhooks cannot normally reach localhost.

### 4. Deploy to Vercel

1. Push the repository to GitHub.
2. Import it into Vercel as a Next.js project.
3. Under **Settings → Environment Variables**, add the same four variables from `.env.local`.
4. Apply them to Production, Preview, and Development as needed.
5. Deploy or redeploy after changing variables.

Do not use Vercel's optional MongoDB integration when an Atlas cluster is already configured.

### 5. Register the shared webhook

After deployment, run:

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://<YOUR-APP>.vercel.app/api/telegram","secret_token":"<YOUR_WEBHOOK_SECRET>"}'
```

The webhook secret must exactly match `TELEGRAM_WEBHOOK_SECRET` in Vercel.

Check it with:

```bash
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"
```

## Test the multi-user flow

1. Open the deployed website.
2. Select **Create an account**.
3. Register with a unique username and password of at least 10 characters. Usernames may contain letters, numbers, and underscores.
4. Open **Connect Telegram**.
5. Follow the generated one-time Telegram link and press **Start**.
6. The bot should confirm the account connection.
7. Send `/newfolder Computing / Database`.
8. Send a learning note.
9. Refresh the dashboard and open the folder.
10. Register a second test account and verify it cannot see the first account's entries.

## Folder and revision flow

```text
Computing
└── Database
    ├── MongoDB
    └── PostgreSQL
```

Create a complete path with:

```text
/newfolder Computing / Database / MongoDB
```

Each entry records its original learning date. The dashboard schedules five review stages:

| Stage | Target |
| --- | --- |
| Revision 1 | 1 day after learning |
| Revision 2 | 3 days after learning |
| Revision 3 | 7 days after learning |
| Revision 4 | 14 days after learning |
| Revision 5 | 30 days after learning |

Press **Mark revised** after studying an entry. The completion timestamp is stored and the next stage becomes active.

## Media

The current version stores Telegram file references and streams media through an authenticated route. Telegram's standard Bot API download limit is 20 MB. Before operating at public scale, move permanent media to Cloudflare R2, Amazon S3, or Cloudinary and add per-user quotas.

## Security model

- Passwords are never stored directly.
- Raw session tokens are stored only in HTTP-only cookies; MongoDB stores their SHA-256 hashes.
- Session and linking records expire automatically using MongoDB TTL indexes.
- Telegram IDs are unique across accounts.
- Every entry, topic, media request, and revision update is scoped to a user ID.
- The Telegram webhook verifies its secret header.
- Bot and database credentials remain server-side Vercel variables.

Before a large public launch, add email verification, password reset, rate limiting, CSRF protection, durable media storage, monitoring, account deletion, data export, and legal/privacy pages.

## Migration from the original personal version

The old variables below are no longer used:

```text
ALLOWED_TELEGRAM_USER_ID
DASHBOARD_PASSWORD
SESSION_SECRET
```

Existing personal entries do not contain a new account `user_id`, so they will not appear in multi-user dashboards. Migrate or archive them before removing old data.

## Future AI/RAG phase

The multi-user identity foundation must remain in place before adding AI. Planned additions:

1. Transcribe audio and video in background jobs.
2. Split learning material into user-owned chunks.
3. Store embeddings in MongoDB Atlas Vector Search.
4. Retrieve only chunks matching the authenticated user ID.
5. Generate quizzes from personal notes.
6. Optionally combine trusted external information with citations.
7. Adapt revision timing based on quiz performance.

## Verification

```bash
npm run typecheck
npm run build
```
