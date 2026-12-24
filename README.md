<div align="center">

<img src="docs/icon.png" width="96" alt="">

# Gloria

**Earn your game time by getting things done.**

For people who want to grow without giving up rest.

[Open in the browser](https://gloria-day.vercel.app) · [Download for Mac or Windows](https://github.com/oleksandrhaiu/gloria/releases/latest) · [Self-hosting](#self-hosting) · [Code signing policy](#code-signing-policy)

<img src="docs/today.webp" alt="The Today screen with tasks, subtasks and lists">

</div>

## Overview

Self-improvement and rest tend to compete: one day goes to work with no breaks, the next to games
with no end. Gloria replaces willpower with a fixed exchange rate. Finished tasks, focus sessions,
habits and sleep earn game time, and that time has a daily limit. Rest stops being a reason for guilt
and becomes the result of the work you did.

Everyone earns under the same rules: equal effort gives equal results. Gloria runs in the browser,
installs as a web app on phones, and has native shells for macOS and Windows.

## How it works

1. **Plan.** Add tasks for today, for a date, or with no date at all.
2. **Earn.** Finished tasks, focus sessions and habits give points.
3. **Play.** Games open after **30 points** and a logged night of sleep. Each point is worth 1, 2 or 3
   minutes of play (your choice), up to the daily limit.

Nothing is blocked by force. Gloria keeps the time, sends reminders and plays a quiet sound. The
decision stays yours.

### Earning rules

| Rule | Default |
| --- | --- |
| Points per task | 0, 2, 5, 10 or 20, depending on difficulty |
| Hard tasks | At most 2 per day |
| Tasks finished without a timer | Up to 30 points a day, focus time adds the rest |
| Habits | Up to 15 points a day |
| Daily game limit | 120 min, or 45 min after a missed night or on a sick day |
| Weekend bank | Up to 30 min of weekday overflow, plus 15 min for keeping your habits |
| Emergency unlock | Twice a month, costs half of the weekend bank |
| Gentle days | Twice a month |
| Day boundary | Midnight in your time zone |

Streaks never burn. A missed day is a reason to look at what happened, not a penalty.

Points can be turned off entirely: **Tracker** mode only counts game time, and **Tasks** mode hides
games altogether.

## Features

| | |
| --- | --- |
| **Tasks** | Lists and folders, subtasks, due dates and times, reminders, repeats, tags, priorities, Markdown notes with images, multi-select and bulk actions |
| **Focus** | Pomodoro and stopwatch timers, sessions linked to tasks, daily history |
| **Games** | A shelf of covers from Steam and Twitch, a play timer, warnings before time runs out |
| **Sleep** | One-tap bedtime and wake-up check-ins, a schedule fitted to your age and habits, an evening wind-down plan, and the real wake-up time when you checked in late |
| **Habits** | Daily or on chosen weekdays, strength and streak stats, a calendar, habits that check themselves from your sleep, habits shared with friends |
| **State** | Sick and low-energy modes that lower the bar for a day without breaking streaks |
| **Progress** | This week compared with last week, a calendar of past days, a full history of finished work |
| **Friends** | Points and streaks visible only to accepted friends. Task names stay private |
| **Appearance** | Live or minimal look, color themes, a custom accent color, synced across devices in real time |

Available in **English**, **Ukrainian** and **Russian**.

<table>
  <tr>
    <td><img src="docs/focus.webp" alt="The Focus screen"></td>
    <td><img src="docs/sleep.webp" alt="The Sleep screen"></td>
  </tr>
</table>

## Installation

### Web and mobile

Open [gloria-day.vercel.app](https://gloria-day.vercel.app) in any modern browser.

- **iPhone and iPad:** in Safari, tap **Share → Add to Home Screen**, then open Gloria from
  its icon. It runs full screen and can send notifications.
- **Android:** choose **Install app** from the browser menu.

### macOS

macOS 12 or later, Apple Silicon and Intel. The running timer lives in the menu bar.

```bash
curl -fsSL https://raw.githubusercontent.com/oleksandrhaiu/gloria/main/install.sh | bash
```

<details>
<summary>Manual installation</summary>

1. Download [`Gloria.dmg`](https://github.com/oleksandrhaiu/gloria/releases/latest/download/Gloria.dmg)
   and drag Gloria into Applications.
2. The app is not yet signed with an Apple Developer ID, so macOS blocks the first launch. Open
   **System Settings → Privacy & Security** and click **Open Anyway**.

</details>

Closing the window keeps Gloria in the menu bar. Press <kbd>⌘Q</kbd> to quit.

### Windows

Windows 10 and 11. The running timer appears in the window title on the taskbar.

```powershell
irm https://raw.githubusercontent.com/oleksandrhaiu/gloria/main/install.ps1 | iex
```

<details>
<summary>Manual installation</summary>

1. Download [`Gloria-Setup.exe`](https://github.com/oleksandrhaiu/gloria/releases/latest/download/Gloria-Setup.exe)
   and run it.
2. Until code signing is approved, SmartScreen may warn about an unknown publisher. Click
   **More info → Run anyway**.

</details>

Closing the window keeps Gloria in the system tray. Right-click the tray icon to quit.

The desktop apps load the website, so new features reach them without reinstalling. When a new shell
version is released, the app offers a one-click update.

## Privacy

- The server is the only source of time. The device clock never affects points or access.
- Every table is protected by Postgres Row Level Security. Clients read only their own rows, and all
  writes go through the server API.
- Others see only your name, avatar and bio. Points and streaks are shared only with friends who
  have both accepted.
- Deleting your account erases all of your data, including uploaded files.
- No ads, no analytics, no tracking.

Full policy: [gloria-day.vercel.app/privacy](https://gloria-day.vercel.app/privacy).

## Self-hosting

**Requirements:** Node.js 24 and a free [Supabase](https://supabase.com/dashboard) project.

```bash
git clone https://github.com/oleksandrhaiu/gloria.git && cd gloria
npm install
cp .env.example .env.local        # fill in the keys; hints are inside

npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push --remote     # create the schema

npm run dev                       # http://localhost:3000
```

**Sign-in.** Enable Google under Supabase → Authentication → Sign In / Providers, then add
`http://localhost:3000/auth/confirm` under URL Configuration. Without Google, create a user with a
password under Authentication → Users once the schema is in place and sign in at `/login?password`
(or under “Email and password” when opened from the iPhone Home Screen).

**Demo data.** `npm run seed:demo` creates `demo@example.com` with six weeks of history, lists,
habits and four friends, and prints the passwords. Set `DEMO_PASSWORD` and `FRIENDS_PASSWORD` to use
your own. Running it again rebuilds only the demo accounts.

<details>
<summary>Deploying to Vercel and scheduled notifications</summary>

1. Import the repository into [Vercel](https://vercel.com/new) and copy every variable from
   `.env.local`. Set `VAPID_SUBJECT` to your deployment URL.
2. Add `https://<your-domain>/auth/confirm` under URL Configuration in Supabase.
3. In Supabase → SQL Editor, store the app URL and the scheduler secret. The secret must match
   `CRON_SECRET`:
   ```sql
   select vault.create_secret('https://<your-domain>', 'app_url');
   select vault.create_secret('<CRON_SECRET value>', 'cron_secret');
   ```

</details>

<details>
<summary>Building the desktop app</summary>

Install [Rust](https://rustup.rs), plus Xcode Command Line Tools on macOS or Visual Studio Build
Tools on Windows. The website URL is set at build time:

```bash
ME_APP_URL=https://<your-domain> npx @tauri-apps/cli@2 build
```

The [desktop workflow](.github/workflows/desktop.yml) does the same on GitHub Actions. It reads the
URL from the `ME_APP_URL` repository variable, and pushing a `v*` tag publishes a release.

</details>

## Architecture

| Layer | Technology |
| --- | --- |
| Web app | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Backend | Supabase: Postgres, Auth, Realtime, Row Level Security |
| Hosting | Vercel, with scheduled jobs for reminders |
| Notifications | Web Push (VAPID) and a service worker; native notifications on desktop |
| Desktop | Tauri 2 for macOS and Windows |
| Tests | Vitest, with database tests on embedded Postgres (PGlite) |

- All game access is computed by one server function. Clients never repeat the rules.
- The earning rules are pure, tested functions in [`src/lib/rules`](src/lib/rules).
- UI text is written in Russian in the code and translated in [`src/lib/i18n`](src/lib/i18n). A test
  fails if any string is missing a translation.

```
src/app          routes, screens and API
src/components   user interface
src/lib/rules    pure rules: points, sleep, games, habits
src/lib/today    server logic and data access
src/lib/i18n     translations
src-tauri        macOS and Windows shell
supabase         migrations and access policies
tests            unit, screen and database tests
```

### Checks

```bash
npm test            # unit, screen and database tests
npm run typecheck
npm run lint
npm run build
```

Database tests run locally on embedded Postgres. No Supabase project is required.

## Code signing policy

Windows releases are signed with free code signing provided by [SignPath.io](https://signpath.io),
with a certificate by the [SignPath Foundation](https://signpath.org). Signing is being set up, so
until it is approved Windows may warn about an unknown publisher.

- **Committers and reviewers:** [repository contributors](https://github.com/oleksandrhaiu/gloria/graphs/contributors)
- **Approvers:** [oleksandrhaiu](https://github.com/oleksandrhaiu)

Every release is built from this repository by [GitHub Actions](.github/workflows/desktop.yml) and
approved manually before signing. The macOS app is not yet signed with an Apple Developer ID.

## License

[MIT](LICENSE). Game cover art is not stored in this repository and belongs to its respective owners.
