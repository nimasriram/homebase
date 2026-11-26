# Setup guide

This guide assumes it is your first time doing anything like this. Take it slowly, one step at a time. Plan about an hour. You can skip Notion or Google at first and add them later. The app tells you what is missing.

**What you will end up with:** Homebase running on your own computer (and later on your phone), reading your Notion tasks and Google Calendar. Nothing is shared with anyone. Your passwords and tokens stay in a private file on your computer.

**Words you will see**

- **Terminal:** a window where you type commands. In VS Code, open it with the menu **Terminal > New Terminal**. It opens at the bottom.
- **Folder:** the `homebase` folder you downloaded and unzipped. Every command below is typed with the terminal inside this folder. In VS Code, use **File > Open Folder** and pick `homebase`, then open the terminal, and you are already there.
- **`.env`:** a plain text file of private settings (passcode, tokens). It starts with a dot, so Windows may hide it. In VS Code it shows in the file list on the left. In File Explorer, choose **View > Show > Hidden items**.
- **Restart the app:** click in the terminal, press `Ctrl+C` to stop it, then run `npm start` again. You must do this every time you change `.env`.

---

## 1. Get the code running on your computer

1. **Install Node.** Go to nodejs.org, download the **LTS** version (22 or newer is best; 20.12 or newer works), and run the installer with the default options. To check it worked, open a terminal and type `node -v`. You should see a number like `v22.x.x`.
2. **Open the `homebase` folder** in VS Code (File > Open Folder), then open a terminal (Terminal > New Terminal).
3. **Create your `.env` file.** In the file list, find `.env.example`. Copy it and rename the copy to exactly `.env`. (Or in the terminal on Windows: `copy .env.example .env`.)
4. **Make your secret keys.** In the terminal, run:
   ```
   npm run keys
   ```
   It prints a few lines that look like `VAPID_PUBLIC_KEY=...`. Copy them and paste them into `.env`, replacing the empty lines with the same names.
5. **Choose a passcode.** In `.env`, set `ACCESS_KEY=` to a passcode you will remember (6 or more characters). A short phrase is fine. You will type it once on each device.
6. **Set your timezone and address.** In `.env`:
   - `APP_TZ=America/Chicago` (use your own timezone name so reminders arrive at the right hour)
   - `BASE_URL=http://localhost:8787` for now. **It must be only the address, with nothing after the number.** Do not add `/api/...` to it.
7. **Start it.** Run:
   ```
   npm start
   ```
   Leave this terminal open. Homebase only works while it is running. Open **http://localhost:8787** in your browser and sign in with your passcode.

If the page says "refused to connect", the app is not running. Go back to the terminal, make sure you are inside the `homebase` folder, and run `npm start`.

Right now you can see the app but there are no tasks or events. That is expected.

---

## 2. Connect Notion (your tasks)

**Make an integration.** This is a little key that lets Homebase read your Notion.

1. Go to **notion.so/profile/integrations** (or in Notion: your name at top left > **Settings** > **Connections** > **Develop or manage integrations**).
2. Click **New integration**. Name it `homebase`, pick your workspace, and make sure the type is **Internal**. Save.
3. On the next page, find **Internal Integration Secret** (it starts with `ntn_` or `secret_`). Click **Show**, then **Copy**.
4. In `.env`, paste it after `NOTION_TOKEN=`.

**Let the integration see your database.** This is the step people miss. Notion hides everything from an integration until you share it.

1. Open your task database in Notion **as its own full page**. If your tasks are a table on a bigger page, click the small arrow next to the table's title to open it full page.
2. Click the **...** menu at the top right, then **Connections** (it can also appear as **Add connections**), and choose your `homebase` integration. Confirm.

If you later duplicate or recreate the database, you must share the new one the same way.

**Copy the database ID.**

1. With the database open as a full page, look at the address bar in your browser (or choose **Share > Copy link**).
2. The link looks like `https://www.notion.so/yourname/0123456789abcdef0123456789abcdef?v=...`.
3. Copy the **32 letters and numbers between the last `/` and the `?v=`**. Do not include `?v=` or anything after it. That `?v=` part is a view, not the database.
4. In `.env`, paste it after `NOTION_DATABASE_ID=`.

**Restart the app.** Tasks should appear on the Today page.

**What the app expects in your database:**

- A title column (the task name)
- A checkbox column (done or not)
- A date column (due date; names like "Due" work best)
- A select column for priority (High, Medium, Low are fine)
- Optional: a select column named **Category** (school, work, personal, club, leadership, internship). If you do not have one, the app guesses from the task name and you can fix any guess in the app.

If it picks the wrong column, set the `NOTION_PROP_...` lines in `.env` (they are in `.env.example`, commented out).

---

## 3. Connect Google Calendar (read-only)

Homebase only reads your calendar. It cannot change or delete anything. This part is long because Google asks for a lot of forms. Go slowly, and do not worry about the scary-sounding words.

### 3a. Make a project

1. Go to **console.cloud.google.com** and sign in with the Google account that owns your calendar.
2. At the top, click the project picker (it may say "Select a project"), then **New project**. Name it `homebase` and click **Create**. Make sure it is selected at the top afterward.

### 3b. Turn on the Calendar API

1. In the search bar at the top, type **Google Calendar API** and click the result.
2. Click **Enable**.

### 3c. Set up the consent screen (the permission page you will see)

1. Search for **Google Auth Platform** in the top search bar and open it. Click **Get started**.
2. **App information:** App name `Homebase`, and choose your email as the support email.
3. **Audience:** choose **External**.
4. **Contact information:** your email.
5. Agree to the policy and click **Create**.

**Branding (only if it asks for links).** Google may ask for a home page or privacy policy link, and rejects `http://` and made-up addresses. If your form will not save, you can make a free page for this:

1. Make a free account at github.com and a new **public** repository (for example `homebase`).
2. In the repository, go to **Settings > Pages**, choose to publish from the main branch, and save. After a minute you get an address like `https://YOURNAME.github.io/homebase/`.
3. Use that `https://` address for the home page and privacy policy fields. For **Authorized domains**, enter only the domain without `https://` or any path (for example `YOURNAME.github.io`).

### 3d. Add permission and yourself

1. In Google Auth Platform, open **Data Access** > **Add or remove scopes**. Search for `calendar.readonly`, tick the one that ends in `/auth/calendar.readonly`, and click **Update**, then **Save**.
2. Open **Audience**. Under **Test users**, click **Add users** and add your own email.

### 3e. Make the credentials

1. In Google Auth Platform, open **Clients** and click **Create client**.
2. Type: **Web application**. Name: `homebase`.
3. Under **Authorized redirect URIs**, click **Add URI** and paste exactly:
   ```
   http://localhost:8787/api/setup/google/callback
   ```
   (When you move to a public address later, add a second one using that address in place of `http://localhost:8787`.)
4. Click **Create**. A box shows your **Client ID** and **Client secret**. Copy both.
5. In `.env`, paste them after `GOOGLE_CLIENT_ID=` and `GOOGLE_CLIENT_SECRET=`. **Restart the app.**

### 3f. Sign in once and copy the token

1. With the app running and you signed in, go to **http://localhost:8787/api/setup/google/start** (or in the app, **Settings > Connections > Connect Google Calendar**).
2. Choose your account.
3. You will see **"Google hasn't verified this app."** This is normal for a personal app. Click **Advanced**, then **Go to Homebase (unsafe)**. It is your own app, so this is safe. Tick the calendar permission and click **Continue**.
4. The next page shows a **refresh token**. Copy it into `.env` after `GOOGLE_REFRESH_TOKEN=`. **Restart the app.**

### 3g. Do not skip this: stop the token from expiring

While your app is in "Testing", Google **deletes the token after 7 days**, and your calendar will quietly stop loading with an error like "Google sign-in expired."

1. In Google Auth Platform, open **Audience**.
2. Under Publishing status, click **Publish app** and confirm.
3. You do not need to submit for verification. That is only for apps with many users.
4. If you already got a token before publishing, repeat 3f once to get a fresh one.

Your calendar events should now appear on Today and Plan. Each event uses its Google Calendar color.

---

## 4. Put it somewhere your phone can reach

`localhost` only works on the computer that is running it. For your phone you need a public **https** address, and the app must stay awake so reminders arrive on time. A host that puts apps to sleep when idle will make reminders late or missing.

Good options:

- A small always-on host that can run a Docker container or Node app and keeps a persistent disk (Fly.io, Railway, a small VPS, or a Raspberry Pi at home with a secure tunnel).
- Whichever you pick: copy each value from your `.env` into the host's settings (never upload the `.env` file itself), set `BASE_URL` to your final https address, and mount a persistent disk at `/data` (the Dockerfile uses it).
- In Google, add a second redirect URI for the new address (step 3e), and publish the app (step 3g).

To check it, open `YOUR-ADDRESS/healthz`. It should say `ok`.

Just trying it out? You can skip this section and use Homebase on your computer first.

---

## 5. Put it on your iPhone

1. Open your address in **Safari** (not Chrome) and sign in with your passcode.
2. Tap the **Share** button (the square with an arrow), scroll down, and tap **Add to Home Screen**. Tap **Add**.
3. Open Homebase from your **Home Screen** icon.
4. Go to **Settings** (bottom right), tap the menu button, choose **Reminders**, then tap **Turn on for this device** and allow notifications.
5. Tap **Send a test**. A notification should arrive.
6. Press **Save** if the Save bar appears.

iPhone only allows web notifications for apps added to the Home Screen, and your iPhone needs iOS 16.4 or newer.

---

## 6. Use it as an app on your computer

- **Chrome:** open your address, click the three dots at the top right, then **Cast, save, and share > Install page as app**. (Some versions say **Install Homebase**.)
- **Edge:** open the **...** menu, then **Apps > Install this site as an app**.

It opens in its own window and shows in your Start menu.

---

## 7. NFC tags

You need NFC tags that can store a link. NTAG213 is the usual choice, sold in small packs. iPhone XS and newer read tags with no app open.

1. **Get your links.** Open **Settings > NFC tags** in the app and tap **Copy link** next to each tag. (Or run `npm run tags` in the terminal.)
2. **Write one link per tag.** Install a free tag writer app such as "NFC Tools" on your iPhone. Choose **Write > Add a record > URL/URI**, paste the link, tap **Write**, and hold the top of your phone to the tag.
3. **Stick them where you planned:**
   - **Bathroom** opens the morning routine.
   - **Bedside** opens the morning plan before noon and the evening wrap-up after.
   - **Car** opens "Heading out" with your family messages.
   - **Social pass** starts the timed TikTok and Instagram pass.
   - **Desk (optional)** opens today's list.
4. **Test it:** tap the tag with your phone. It signs you in on its own and opens the right screen.

Tags open in Safari. If you also want the Home Screen app signed in, type your passcode there once.

**Keep the links private.** They sign anyone in. Do not post photos of your tags or the links. If one leaks, change `ACCESS_KEY` in `.env`, restart, and rewrite your tags.

You can find the same screens inside the app under **Moments** if you do not have tags yet.

---

## 8. Family message (optional)

The app already prepares the message and opens the share sheet. To send it automatically from an iPhone Shortcut:

1. Open the **Shortcuts** app and create a new shortcut.
2. Add **Get Contents of URL**. URL: `https://YOUR-ADDRESS/api/message/day`. Method: **GET**. Add a header named `Authorization` with the value `Bearer YOUR_ACCESS_KEY` (replace with your passcode).
3. Add **Send Message** and pass the result as the message. Choose your family group.
4. In the **Automation** tab, create a personal automation for **NFC**, scan your bedside tag, and run this shortcut.

Other messages: `/api/message/car` ("on my way home" plus meetings left today) and `/api/message/home`. In **Settings > Family message**, choose which calendars may appear so work and supplement events do not leak into the family note. Depending on your iOS version, Shortcuts may still ask you to confirm before it sends.

---

## 9. Screen time and the TikTok taper

- Keep your iPhone Screen Time limits for TikTok and Instagram. Homebase cannot read or block them.
- Once a week (the Sunday evening wrap-up reminds you), open iPhone **Settings > Screen Time > See All App & Website Activity**, read the daily average for each app, and log it in Homebase under **Moments > Social pass**.
- The first log becomes your starting point. Each week the daily target drops by the percentage you chose (10% by default) until it reaches your goal.
- Change the goals, the weekly drop, or the pass length in **Settings > Screen time**, then press **Save**.
- The pass is a timer you start on purpose. For it to hold, consider handing the Screen Time passcode to a trusted friend.

---

## 10. Make it yours

Everything here is in **Settings**. On phones, tap the menu button to open the list. Changes only count after you press the **Save** button that appears at the bottom.

- **Your day:** how many tasks to show, daily goal, morning routine, signs to watch, people who can help.
- **Gentle mode:** how many tasks show in Gentle mode, and which care tools appear on Today.
- **Garden:** rename your plant.
- **Look:** light, dark or auto, and the accent color.
- **Calendars:** which calendars show, and which get a **Went** check-off for attendance (classes are picked for you by default).

On the **Today** page, the Normal and Gentle buttons switch modes. Gentle mode shows only a couple of tasks and a care plan. The corner garden opens and closes with its small button.

---

## Sharing the code on GitHub safely

Never upload these two. They are already listed in `.gitignore`, which tells git to skip them:

- `.env` (your passcode and tokens)
- `data/` (your saved data)

Before your first push, run `git status` and check that neither appears. If a secret ever goes up by accident, rotating it is the only real fix: make a new Notion token and Google client secret, and change `ACCESS_KEY`.

---

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Page refuses to connect** | The app is not running. Open a terminal inside the `homebase` folder and run `npm start`. |
| **"Couldn't load tasks" with "Invalid request URL"** | `NOTION_DATABASE_ID` is wrong. Use only the 32 characters before `?v=` from the database's full-page link. |
| **"Could not find data_source"** | Share the database with your integration (step 2: **...** > **Connections**). If it is a linked view, share the original database it points to. |
| **Tasks empty but no error** | The database may be missing the columns listed in step 2. Check the column names and the `NOTION_PROP_` lines. |
| **"Couldn't load your calendar" or "Google sign-in expired"** | Your Google token ran out. Publish the app (step 3g), then repeat step 3f and paste the new refresh token. Restart. |
| **Google says "app hasn't verified"** | Normal. Click **Advanced > Go to Homebase (unsafe)**. |
| **Google says "redirect_uri_mismatch"** | The redirect address you added does not match exactly. It must be `YOUR-BASE-URL/api/setup/google/callback`, and `BASE_URL` in `.env` must be only the address. |
| **Google branding form will not save** | Use `https://` links from a free GitHub Pages site, and enter the authorized domain without `https://`. |
| **Changes to `.env` do nothing** | Stop the app with `Ctrl+C` and run `npm start` again. |
| **No notifications** | Confirm the app is on your Home Screen, notifications are allowed in iPhone Settings, and the server is awake. Use **Send a test** in Settings > Reminders. |
| **An NFC tag asks for the passcode** | The link was copied wrongly, or `ACCESS_KEY` changed. Copy the link again and rewrite the tag. |
| **Reminders come at the wrong hour** | Set `APP_TZ`, for example `America/Chicago`. |
| **The look did not update after an update** | Close and reopen the app, or hard refresh with `Ctrl+Shift+R`. |