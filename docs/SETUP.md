# Setup guide

Plan about an hour the first time. Do the steps in order. You can skip Google or Notion at first and add them later; the app tells you what is missing.

## 1. Get the code running on your computer

1. Install Node 22 (or any version from 20.12 up) from nodejs.org.
2. Open a terminal in the `homebase` folder.
3. Copy `.env.example` to `.env`.
4. Run `npm run keys` and paste the three printed lines into `.env`.
5. In `.env`, set `ACCESS_KEY` to a passcode you will remember (6 or more characters). A short phrase is fine.
6. Run `npm start` and open http://localhost:8787. Sign in with your passcode.

## 2. Connect Notion

1. Go to notion.so/profile/integrations and create an **internal** integration. Copy its secret into `NOTION_TOKEN`.
2. Open your task database in Notion. Choose **...** > **Connections** and add your integration. Without this step Notion hides the database from the app.
3. Copy the database id into `NOTION_DATABASE_ID`. It is the 32-character part of the database's URL, before the `?v=`.
4. Restart the app.

The app finds your columns by type: the title, the checkbox, the date (it prefers names like "Due"), and a priority select. Your "due in" formula is ignored, which is fine. If it picks the wrong column, set the `NOTION_PROP_*` lines in `.env`.

If your Notion has a "Category" select column, the app uses it for school, work, personal, club, leadership, and internship. If not, it guesses from the task name. You can correct any guess in the app.

## 3. Connect Google Calendar (read-only)

1. In console.cloud.google.com, create a project and enable the **Google Calendar API**.
2. Set up the **OAuth consent screen**, add yourself as a user, and add the scope `.../auth/calendar.readonly`.
3. Create **OAuth client credentials** (type: Web application). Add this redirect URI, using your own address: `https://YOUR-ADDRESS/api/setup/google/callback` (for local testing, `http://localhost:8787/api/setup/google/callback`).
4. Put the client id and secret into `.env` and restart.
5. While signed in, open `YOUR-ADDRESS/api/setup/google/start`, approve access, and copy the refresh token shown into `GOOGLE_REFRESH_TOKEN`. Restart.
6. **Important:** while the consent screen is in Testing status, Google expires the token after 7 days. On the consent screen page, choose **Publish app**. Because it is only you, you do not need verification.

## 4. Host it so your phone can reach it

Your phone needs a public **https** address, and the server needs to stay awake so reminders can fire on time. A service that puts apps to sleep when idle will make reminders late or missing.

Good options:

- A small always-on host that can run a Docker container or a Node app and keeps a persistent disk (Fly.io, Railway, a small VPS, or a Raspberry Pi at home with a tunnel).
- Whatever you pick, set the values from `.env` in the host's settings, set `BASE_URL` to the final https address, and mount a persistent disk at `/data` (the Dockerfile uses it).

Check `YOUR-ADDRESS/healthz`. It should say `ok`.

## 5. Install on your iPhone

1. Open your address in **Safari** and sign in with your passcode.
2. Tap Share > **Add to Home Screen**. Open Homebase from the Home Screen.
3. Go to **Settings** > **Reminders** and tap **Turn on notifications on this device**. iPhone only allows web notifications for apps added to the Home Screen (iOS 16.4 or newer), so this step matters.
4. Tap **Send a test** to confirm.

## 6. Use it as an app window on your desktop

- **Chrome or Edge on Windows:** open your address, then use the browser menu > **Install Homebase** (Edge: Apps > Install this site as an app). It opens in its own window and appears in the Start menu.

## 7. Set up your NFC tags

You need NFC tags that can store a web link (NTAG213 is the usual choice, sold in small packs). iPhone XS and newer read tags without opening any app.

1. Run `npm run tags`, or open **Settings** > **NFC tags** in the app and tap **Copy link** for each tag.
2. Install a free tag writer app (for example "NFC Tools"), choose **Write** > **Add a record** > **URL/URI**, paste the link, and tap your phone to the tag.
3. Stick the tags where you planned:
   - **Bathroom:** `bathroom` opens the morning routine.
   - **Bedside:** `bedside` opens the morning plan before noon and the evening wrap-up after.
   - **Car:** `car` opens the "heading out" screen with your family messages.
   - **Social pass:** `pass` starts the timed TikTok and Instagram pass.
   - **Desk (optional):** `desk` opens today's list.
4. Tap a tag to test. Each link signs in that browser automatically and opens the right screen.

Tags open in Safari. If you want the Home Screen app signed in too, type your passcode there once.

Do not share photos of your tags or the links. They sign anyone in. If one leaks, change `ACCESS_KEY` and rewrite your tags.

## 8. Family message (optional, fully automatic)

The app already prepares the message and opens the share sheet. To send it automatically with an iPhone Shortcut:

1. Open the Shortcuts app and create a shortcut.
2. Add **Get Contents of URL**. URL: `https://YOUR-ADDRESS/api/message/day`. Method: GET. Add a header `Authorization` with the value `Bearer YOUR_ACCESS_KEY`.
3. Add **Send Message** and pass the previous result as the message. Choose your family group as the recipients.
4. In **Automation**, create a personal automation for **NFC**, scan your bedside tag, and run this shortcut.

Other messages: `/api/message/car` ("on my way home" plus your meetings left today) and `/api/message/home`. In Settings, choose which calendars count as "my schedule" so work and supplements do not leak into the family note. Depending on your iOS version, Shortcuts may still ask you to confirm before sending.

## 9. Screen time and the TikTok taper

- Keep your iPhone Screen Time limits for TikTok and Instagram. Homebase cannot read or block them.
- Once a week (the Sunday wrap-up reminds you), open Settings > Screen Time on your iPhone, read the daily average for each app, and log it on the **Social pass** page.
- The first log becomes your starting point. Each week the daily target drops by the percentage you chose (10% by default) until it reaches your goal. Change the goal, the drop, or the pass length any time under **Change my plan**.
- The pass is a timer you start on purpose. For it to hold, consider handing the Screen Time passcode to a trusted friend.

## Troubleshooting

- **"Couldn't load your tasks":** check that the integration is connected to the database (step 2) and that `NOTION_TOKEN` and `NOTION_DATABASE_ID` are set.
- **Calendar is empty:** check the refresh token. If it worked and then stopped after about a week, publish the Google consent screen (step 3.6) and repeat step 3.5.
- **No notifications:** confirm the app is on your Home Screen, notifications are allowed in iPhone Settings, and the server is awake. Use **Send a test** in Settings.
- **A tag asks for the passcode:** the link was copied wrongly, or `ACCESS_KEY` changed. Run `npm run tags` and rewrite it.
- **Reminders come at the wrong hour:** set `APP_TZ`, for example `America/Chicago`.
