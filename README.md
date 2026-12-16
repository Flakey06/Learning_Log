# Learning Log

A private learning journal you control through Telegram. Send text, videos, MP3 files, audio, or voice notes to your bot, then view your streak and history on a password-protected Vercel dashboard.

## How it works

```text
TELEGRAM (capture)              VERCEL APP (process)             MONGODB (store)

Choose a folder ──────────────► Remember active folder ────────► user_settings
Send a learning log ──────────► Validate and organize ─────────► learning_entries
Create a new folder ──────────► Save the folder ───────────────► topics

                                      │
                                      ▼

                              WEBSITE (review)
                              • Browse folders
                              • See learned dates
                              • Play video/audio
                              • Check due revisions
                              • Mark work as revised
```

Telegram is only the fast input tool. The website is where logs are organized, viewed, and revised. MongoDB stores the folders, active folder choice, learning entries, media references, learned dates, and completed revision dates.

The dashboard can run locally, but the Telegram bot needs a public HTTPS address. Deploying to Vercel provides that address and keeps the bot available when your computer is off.

## Everyday workflow

### First time using a subject

Create a folder from Telegram:

```text
/newfolder Computing / Database
```

The bot creates the folder, makes it active, and confirms the selection. Now send a log:

```text
I learned how MongoDB stores data as documents.
```

The app saves that message inside `Computing / Database` with today's date.

### Continue logging to the same subject

The active folder is remembered. You can keep sending text, video, MP3, audio, or voice notes without selecting it again. Every new item goes into the same folder.

### Change subjects

Send `/topics` and tap a folder button, for example `Driving`. Future logs will go into `Driving` until you choose another folder.

### Review what you learned

Open the Vercel website and sign in. Choose a folder from the left sidebar, open the learning material, and press **Mark revised** after reviewing it. The dashboard records the revision date and schedules the next revision.

## Example folder structure

Folders can have one or more levels. Use `/` to separate each level:

```text
Learning Log
├── Driving
│   ├── Road Signs
│   └── Parking
├── Computing
│   ├── Database
│   │   ├── MongoDB
│   │   └── PostgreSQL
│   └── Web Development
│       └── React
└── Unfiled
```

Examples of commands that create those paths:

```text
/newfolder Driving / Road Signs
/newfolder Computing / Database / MongoDB
/newfolder Computing / Web Development / React
```

`Unfiled` is used automatically when you save something before choosing a folder.

## What you need

- A Telegram account
- A free MongoDB Atlas account
- A GitHub account
- A Vercel account
- Node.js installed on your computer

## 1. Create your Telegram bot

1. Open Telegram and search for the verified `@BotFather` account.
2. Send `/newbot`.
3. Enter a display name, such as `My Learning Log`.
4. Enter a unique username ending in `bot`, such as `jamie_learning_log_bot`.
5. BotFather will give you a token that resembles `123456789:ABC...`. Save it privately. Never publish or commit this token.
6. Open your new bot and press **Start**. It will not reply until the webhook is connected later in this guide.

If you lose the bot chat, send `/mybots` to `@BotFather` and select it from the list.

## 2. Find your Telegram user ID

1. Search Telegram for `@userinfobot`.
2. Press **Start**.
3. Copy the numeric ID it returns, such as `123456789`.

The app uses this ID to make the bot private. Messages from other Telegram accounts are rejected.

## 3. Create a free MongoDB Atlas database

1. Create an account at [mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Create a new project and choose the free **M0** cluster. You do not need a paid cluster for this app.
3. Atlas may generate a database username and password for you. Copy both values and keep them private.
4. Open **Security → Database & Network Access → IP Access List**.
5. Add `0.0.0.0/0`. This does not change your IP address; it allows Vercel's changing server IPs to attempt a connection. A valid database username and password are still required.
6. Return to the cluster and select **Connect → Drivers**.
7. Select the **Node.js** driver and copy the connection string. It resembles:

```text
mongodb+srv://DATABASE_USERNAME:<db_password>@cluster-name.mongodb.net/?retryWrites=true&w=majority
```

8. Replace `<db_password>` with the database password you copied. Remove the `<` and `>` characters.

If the password contains characters such as `@`, `:`, `/`, `#`, or `%`, reset it to a strong password containing letters and numbers, or URL-encode those characters before placing it in the connection string.

You do not need to create a database, collection, columns, or headers manually. The app creates the database and these collections automatically:

```text
learning_log
├── learning_entries  Text, media, folder, learned date, and revision dates
├── topics            Folder paths created through Telegram
└── user_settings     The currently selected Telegram folder
```

## 4. Configure the app locally

In the project folder, copy the example environment file:

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in all seven variables:

```env
MONGODB_URI=mongodb+srv://DATABASE_USERNAME:DATABASE_PASSWORD@YOUR_CLUSTER.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=learning_log

TELEGRAM_BOT_TOKEN=TOKEN_FROM_BOTFATHER
TELEGRAM_WEBHOOK_SECRET=CHOOSE_A_LONG_RANDOM_SECRET
ALLOWED_TELEGRAM_USER_ID=YOUR_NUMERIC_TELEGRAM_ID

DASHBOARD_PASSWORD=CHOOSE_YOUR_DASHBOARD_PASSWORD
SESSION_SECRET=CHOOSE_ANOTHER_LONG_RANDOM_SECRET
```

Important:

- Do not add quotation marks around the values.
- `TELEGRAM_WEBHOOK_SECRET` and `SESSION_SECRET` must be different.
- `.env.local` is ignored by Git and must never be uploaded or shared.
- Restart the development server after changing `.env.local`.

## 5. Test the dashboard locally

Install the dependencies and start the app:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in using `DASHBOARD_PASSWORD`.

At this point:

- The dashboard should open.
- MongoDB Atlas should show `learning_log` after the app connects.
- The dashboard will be empty because you have not saved a Telegram entry yet.
- The bot will not reply yet because Telegram cannot reach `localhost`.

Stop the local server with `Ctrl+C` when you finish testing.

## 6. Upload the project to GitHub

Create an empty repository at [github.com/new](https://github.com/new). Do not add another README or `.gitignore` because the project already includes them.

Run these commands in the project folder, replacing the repository URL:

```bash
git init
git add .
git commit -m "Create private learning log"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

Before pushing, run `git status` and confirm `.env.local` is not listed. If GitHub asks you to sign in, follow its authentication instructions or use GitHub Desktop.

## 7. Deploy the app to Vercel

1. Sign in at [vercel.com](https://vercel.com) using GitHub.
2. Select **Add New → Project**.
3. Import your learning-log repository.
4. Keep the detected framework as **Next.js**.
5. Open **Environment Variables**.
6. Add all seven variables from `.env.local` one at a time:

```text
MONGODB_URI
MONGODB_DB
TELEGRAM_BOT_TOKEN
TELEGRAM_WEBHOOK_SECRET
ALLOWED_TELEGRAM_USER_ID
DASHBOARD_PASSWORD
SESSION_SECRET
```

7. Select Production, Preview, and Development unless you deliberately want different settings.
8. Click **Deploy**.
9. Copy the resulting address, such as `https://your-learning-log.vercel.app`.
10. Open it and confirm you can sign in with `DASHBOARD_PASSWORD`.

## 8. Connect Telegram to Vercel

Run this command in your terminal and replace all three placeholders:

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://<YOUR-APP>.vercel.app/api/telegram","secret_token":"<YOUR_WEBHOOK_SECRET>"}'
```

Replace:

- `<YOUR_BOT_TOKEN>` with `TELEGRAM_BOT_TOKEN`.
- `<YOUR-APP>` with your actual Vercel project address.
- `<YOUR_WEBHOOK_SECRET>` with the exact `TELEGRAM_WEBHOOK_SECRET` used in Vercel.

Remove every `<` and `>` character. A successful response looks like:

```json
{"ok":true,"result":true,"description":"Webhook was set"}
```

## 9. Test the complete app

1. Open your learning-log bot in Telegram.
2. Send `/start`. The bot should reply with instructions.
3. Create and select your first folder by sending `/newfolder Computing / Database`.
4. Send `Today I learned how MongoDB documents work.`
5. The bot should respond with `Saved ✓` and show the selected folder.
6. Refresh the Vercel dashboard. Select **Computing / Database** from the folder sidebar to see the entry.
7. In Atlas, open **Browse Collections** and refresh. You should see:

```text
learning_log
└── learning_entries
```

## Bot inputs and commands

- `/newfolder Computing / Database`: create a folder hierarchy and make it active.
- `/topics` or `/folders`: display buttons for choosing an existing folder.
- `/topic`: show the currently active folder.
- Normal text: save a learning note.
- Video with an optional caption: save a video entry.
- MP3 or audio with an optional caption: save an audio entry.
- Telegram voice message: save an audio entry.
- `/today`: show today's entry count.
- `/week`: show the last seven days' entry count.
- `/help`: show bot instructions.

Every new log is saved to the active folder. The active choice stays in place until you select another folder. If no folder has been selected, the entry is stored under **Unfiled**.

## Folders and revision

Folder paths use `/` between levels. Examples:

```text
Driving
Computing / Database
Computing / Web Development / React
```

The text before each `/` is a folder level. The complete path is saved with every entry. Creating `Computing / Database` does not require you to separately create `Computing`; the command creates the complete path in one step.

The website organizes these paths in its folder sidebar and lets you filter the study library. Selecting **All learning** removes the filter. Each entry shows:

- The folder or topic
- The date it was learned
- Completed revision count
- Next revision date
- Whether revision is due

The revision cycle is scheduled 1, 3, 7, 14, and 30 days after the original learning date:

| Stage | Target date |
| --- | --- |
| Revision 1 | 1 day after learning |
| Revision 2 | 3 days after learning |
| Revision 3 | 7 days after learning |
| Revision 4 | 14 days after learning |
| Revision 5 | 30 days after learning |

When a revision is due, it appears in the **Due for revision** count. Open the entry, study it, then press **Mark revised**. The exact completion time is stored and the entry advances to the next stage. After five revisions, the entry displays **Revision cycle complete**.

## What is stored for each log

A normal learning entry resembles:

```json
{
  "telegram_user_id": "123456789",
  "topic": "Computing / Database",
  "content": "I learned how MongoDB documents work.",
  "learned_at": "2026-12-16",
  "revision_dates": [],
  "created_at": "2026-12-16T10:30:00Z"
}
```

Video and audio entries also contain a private Telegram file reference. The actual bot token is never sent to the browser.

Telegram's standard Bot API only lets this app download files up to 20 MB.

## Check the webhook

If the bot does not reply, run:

```bash
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"
```

Check:

- `url` should end with `/api/telegram` and use the current Vercel domain.
- A large `pending_update_count` means Telegram cannot deliver messages.
- `last_error_message` usually explains the problem.

## Troubleshooting

### The bot does not reply

1. Confirm the Vercel deployment succeeded.
2. Confirm the webhook URL ends with `/api/telegram`.
3. Confirm `TELEGRAM_WEBHOOK_SECRET` in Vercel matches the value passed to `setWebhook`.
4. Confirm `TELEGRAM_BOT_TOKEN` is correct.
5. Redeploy after changing a Vercel environment variable.
6. Check `getWebhookInfo` and the Vercel **Logs** tab.

### The bot says it is private

The sender does not match `ALLOWED_TELEGRAM_USER_ID`. Get your numeric ID again from `@userinfobot`, update it in Vercel, and redeploy.

### The dashboard password does not work

Use the exact `DASHBOARD_PASSWORD` value. After changing it in Vercel, redeploy. Clear the site's cookies or log out before trying the new password.

### MongoDB shows no data

MongoDB remains empty until an entry is successfully saved. Send a text message to the connected bot, wait for `Saved ✓`, then refresh **Browse Collections** in Atlas.

### MongoDB connection fails

Check that:

- `MONGODB_URI` uses the database user, not your MongoDB website login.
- `<db_password>` was replaced and its angle brackets removed.
- `0.0.0.0/0` exists in the Atlas IP Access List.
- The database user exists under **Database & Network Access → Database Users**.
- You redeployed after correcting a Vercel variable.

## Update the deployed app

After changing code locally:

```bash
git add .
git commit -m "Describe the update"
git push
```

Vercel automatically deploys the new GitHub commit.

## Security notes

- Never share `.env.local`, your bot token, MongoDB URI, dashboard password, or session secret.
- Never commit `.env.local` to GitHub.
- Only `ALLOWED_TELEGRAM_USER_ID` can save entries.
- The webhook validates Telegram's secret header.
- The dashboard uses an HTTP-only signed session cookie.
- Media is streamed through an authenticated route, so the bot token is not exposed to the browser.
