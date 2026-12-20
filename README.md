<div align="center">

<img src="docs/icon.png" width="96" alt="">

# Kunzite

**Games for getting things done.** Tasks, focus and habits give points, and one point is up to 3 minutes of games. You choose the rate.

[Open in the browser](https://me-ivory-rho.vercel.app) · [Download for Mac or Windows](https://github.com/oleksandrhaiu/Me/releases/latest) · [Code signing policy](#code-signing-policy) · [Run your own](#run-your-own)

<img src="docs/today.webp" alt="The Today screen: tasks, subtasks and the daily goal">

</div>

## How it works

1. Write down your tasks and do them, with a focus timer or without.
2. Tasks, focus and habits give points.
3. Get 30 points and a logged night of sleep, and games are open. Time follows your rate, up to the daily limit.

Nothing is blocked by force: the app keeps time and warns you, the decision is yours.

## What’s inside

| | |
| --- | --- |
| **Tasks** | Lists, subtasks, dates, tags, notes with formatting and images |
| **Focus** | Pomodoro and stopwatch, history by day |
| **Games** | A shelf of covers, a timer, warnings at 10 and 2 minutes |
| **Sleep** | Bedtime and wake-up with a button, a schedule that suits you |
| **Habits** | Every day or on chosen weekdays, a card with stats, shared with friends |
| **Friends** | Points and streaks only for people you accepted. Nobody sees your task names |

The app speaks English, Ukrainian and Russian.

<table>
  <tr>
    <td><img src="docs/focus.webp" alt="Focus"></td>
    <td><img src="docs/sleep.webp" alt="Sleep"></td>
  </tr>
</table>

## The app

### Windows

Windows 10 and 11. The timer shows in the window title on the taskbar. Paste into PowerShell:

```powershell
irm https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.ps1 | iex
```

<details>
<summary>Or download the file</summary>

1. Download [`Kunzite-Setup.exe`](https://github.com/oleksandrhaiu/Me/releases/latest/download/Kunzite-Setup.exe)
   and open it.
2. The app isn’t signed with a paid certificate, so Windows may show a blue window. Click
   **More info → Run anyway**.

</details>

The close button hides the window, the icon stays next to the clock. To quit, right-click it.

### Mac

Apple Silicon and Intel, macOS 12 or later. The timer lives in the menu bar. Paste into Terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.sh | bash
```

<details>
<summary>Or download the file</summary>

1. Download [`Kunzite.dmg`](https://github.com/oleksandrhaiu/Me/releases/latest/download/Kunzite.dmg)
   and drag Kunzite into Applications.
2. The app isn’t signed with a paid Apple certificate, so macOS won’t open it the first time. Go to
   **System Settings → Privacy & Security** and click **Open Anyway**.

</details>

The close button hides the window, the timer stays in the menu bar. To quit, press <kbd>⌘Q</kbd>.

New features of the website appear in both apps by themselves.

### Phone

On iPhone open the website in Safari and tap **Share → Add to Home Screen**. On Android choose
**Install app** in the browser menu.

## Code signing policy

Windows releases are signed with free code signing provided by [SignPath.io](https://signpath.io),
certificate by [SignPath Foundation](https://signpath.org). Signing is being set up: until it is
approved, Windows may warn about an unknown publisher.

- Committers and reviewers: [repository collaborators](https://github.com/oleksandrhaiu/Me/graphs/contributors)
- Approvers: [oleksandrhaiu](https://github.com/oleksandrhaiu)

Every release is built from this repository by [GitHub Actions](.github/workflows/desktop.yml) and
approved by hand before signing. The Mac app is not signed with an Apple Developer ID yet.

Privacy policy: [me-ivory-rho.vercel.app/privacy](https://me-ivory-rho.vercel.app/privacy). In short, the apps only open the website, and the website
stores only what you enter, with no ads, analytics or tracking.

## Run your own

You need Node.js 24 and a free [Supabase](https://supabase.com/dashboard) project.

```bash
git clone https://github.com/oleksandrhaiu/Me.git && cd Me
npm install
cp .env.example .env.local        # fill in the keys, hints are inside

npx supabase login
npx supabase link --project-ref <project ref>
npx supabase db push --remote     # create the tables

npm run dev                       # http://localhost:3000
```

To sign in with Google, turn it on in Supabase: Authentication → Sign In / Providers. Then add
`http://localhost:3000/auth/confirm` in URL Configuration. It also works without Google: create a
user with a password in Authentication → Users, but only after the tables.

To see every feature at once, `npm run seed:demo` creates `demo@example.com` with six weeks of
history, lists, habits and four friends, and prints the passwords (`DEMO_PASSWORD` and
`FRIENDS_PASSWORD` keep your own). Running it again rebuilds the demo
accounts from scratch and touches nothing else.

<details>
<summary>Deployment and scheduled notifications</summary>

1. Import the repository into [Vercel](https://vercel.com/new) and copy all variables from
   `.env.local`. `VAPID_SUBJECT` is the address of your app on Vercel.
2. Add `https://your-app-address/auth/confirm` to URL Configuration in Supabase.
3. In Supabase → SQL Editor save the address and the secret for the scheduler. The secret must match
   `CRON_SECRET`:
   ```sql
   select vault.create_secret('https://your-app-address', 'app_url');
   select vault.create_secret('CRON_SECRET value', 'cron_secret');
   ```

</details>

<details>
<summary>Your own desktop app</summary>

You need [Rust](https://rustup.rs), plus Xcode Command Line Tools on a Mac or Visual Studio Build
Tools on Windows. The website address is set at build time:

```bash
ME_APP_URL=https://your-app-address npx @tauri-apps/cli@2 build
```

[desktop.yml](.github/workflows/desktop.yml) does the same on GitHub: it takes the address from the
`ME_APP_URL` repository variable, and a tag like `v1.2.3` publishes a release.

</details>

## Under the hood

Next.js and TypeScript, Tailwind, Supabase (Postgres, auth, Row Level Security), Vercel, Tauri for
Mac and Windows.

- Only the server sets the time, the device clock doesn’t affect points.
- Everyone’s rows are protected in the database itself, deleting an account erases everything.
- Earning rules are plain functions with tests in [src/lib/rules](src/lib/rules).
- Texts are written in Russian in the code and translated in [src/lib/i18n](src/lib/i18n). A test
  catches anything left without a translation.

```
src/app          screens and API
src/components   interface
src/lib/rules    rules: points, sleep, games, habits
src/lib/i18n     translations
src-tauri        the app for Mac and Windows
supabase         tables and access
```

```bash
npm test && npm run typecheck && npm run lint
```

Database tests run on an embedded Postgres, no Supabase needed.

## License

[MIT](LICENSE): use it, change it, make it yours. Game covers are not stored in the repository and belong to their owners.
