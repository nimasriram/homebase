# Homebase

A private, gentle productivity hub for one person. It pulls your tasks from Notion and your schedule from Google Calendar, shows only the few things that matter today, and uses NFC tags around your home to start the moments that help you stay consistent.

Built for low-energy and burnout-prone days: small lists, tiny steps, a pet whose growth stops when your day is done, and a care page for when you need to slow down.

Runs on your phone (installed to the Home Screen) and on your desktop (as an app window). You host your own copy, so your data stays yours.

## What it does

- **Notion, both ways.** Check a task off in the app or in Notion and the other updates. Add tasks in the app and they land in your Notion database.
- **Google Calendar.** Every calendar you have, merged into one day view.
- **Today.** Your top 3 to 5 tasks, ranked by priority and due date. Big tasks break into tiny steps.
- **Gentle mode.** About 2 professional tasks and 1 personal task, then you are done. The numbers are yours to change.
- **Pet.** Completing tasks grows it. After your daily goal it naps and gives no more XP, so there is nothing to chase.
- **Care page.** Notice early signs of burnout, take a walk or a break, ask someone to take a task, set a deadline boundary with a first tiny step, reach out to someone, journal.
- **NFC tags.** Bathroom (morning routine), bedside (morning plan or evening wrap-up, depending on the hour), car (message your family), desk, and a social pass tag. Tapping one signs you in and opens the right screen.
- **Reminders.** Gentle push notifications for the morning plan, assignment deadlines, and an evening wrap-up, with quiet hours.
- **Family message.** A short note about your schedule, ready to send to a group chat.
- **Social pass.** A timed window (default 2 hours) for TikTok and Instagram, plus a weekly log and a target that eases down a little each week.

## What it cannot do (on purpose, and because of iPhone limits)

- It cannot read iPhone Screen Time or block apps. Apple does not allow websites to do that. You log your weekly numbers (about ten seconds), and the social pass is a commitment timer. Keep the iPhone Screen Time limit on, and consider giving the Screen Time passcode to a friend.
- It cannot send a text by itself. It opens the share sheet with the message filled in. For fully automatic sending, `docs/SETUP.md` shows an iPhone Shortcut that fetches the message from your app.
- An NFC tag opens Safari. Your Home Screen app keeps its own sign-in on iPhone, so enter your passcode once in the Home Screen app. Your data is the same in both because it lives on your server.

## Quick start

You need Node 20.12 or newer.

```bash
git clone <your fork or copy of this repo>
cd homebase
cp .env.example .env      # then fill it in
npm run keys              # paste the printed values into .env
npm start
```

Open `http://localhost:8787`. For phone use you need a public https address, so follow **[docs/SETUP.md](docs/SETUP.md)** for hosting, Notion, Google, NFC tags, and desktop.

## Using it as your own copy

Anyone can run their own Homebase. Each person creates their own passcode (`ACCESS_KEY`), Notion connection, and Google connection. There is no shared server and no account system, so nobody else can see your data.

## Security notes

- Everything except the login screen is locked behind your passcode. Wrong guesses are rate limited.
- NFC tag links contain a signed token, not your passcode. Change `ACCESS_KEY` to revoke every tag and device at once.
- Anyone who can physically tap your tag can open the app, so place tags where you are comfortable with that.
- Google access is read-only. Notion access is limited to the database you share with your integration.
- Keep `.env` private. It is in `.gitignore`.

## Tests

```bash
npm test
```

The tests use fake Notion and Google servers, so they never touch your accounts.

## License

MIT
