# Diepenveense Lui

Private web app for a group of friends. Friends log in with a code sent by email. The app splits the costs of a trip or dinner and helps to pick a date.

## Commands

- `npm install` installs what the app needs. Run it once after downloading the code.
- `npm run dev` shows the app locally.
- `npm test` checks the calculations.
- `npm run build` creates the website files in `dist`.

## Where things are

- `src/services.ts`: the services on the start screen
- `src/features/expenses`: the cost splitting screens and calculations
- `src/features/dates`: the date picker
- `src/features/access`: the page where an admin decides who can use what
- `src/features/groups`: what lists and date polls share: people, the lock, the overview and the trash
- `src/login`: the login screen
- `src/data`: the data layer, the only code that talks to Supabase. `store.ts` keeps the data ready, so pages show at once and are then brought up to date. The phone remembers it until logging out.
- `src/snapshot.ts`: shows the last screen at once while the app starts, together with the script in `index.html`
- `src/update.ts`: finds and shows new versions of the installed app
- `src/styles/theme.css`: colors, fonts and spacing
- `vite.config.ts`: the base path (`/` on a custom domain), app name and icons

## Publishing

Pushing or merging to `main` does not change the website. Only a version tag such as `v0.0.2` runs `.github/workflows/publish.yml`, which tests, builds and publishes the site to GitHub Pages.

To release, get the latest `main` and raise the version:

- `git switch main`
- `git pull`
- `npm version patch`

`npm version patch` turns 0.0.1 into 0.0.2. Use `minor` for 0.1.0 or `major` for 1.0.0. It first runs the tests and a build, then changes the version, commits, tags and pushes. The push publishes the site.

Afterwards, GitHub's list of deployments is cleaned up: only the current and the previous one stay. Every version keeps its tag.

This needs two settings, made once on GitHub:

- Settings, Pages: set Source to "GitHub Actions".
- Settings, Environments, `github-pages`: under "Deployment branches and tags", add a tag rule `v*`.

## Database

The Supabase project is `rtzlznezfsqdtoqqriko` in Frankfurt (`eu-central-1`). All tables and security rules are in `supabase/migrations`. Never change them in the dashboard, and never edit a migration that has been applied; add a new one with `npx supabase migration new <name>`.

Connect your computer once:

- `npx supabase login`
- `npx supabase link --project-ref rtzlznezfsqdtoqqriko`

Then apply new migrations, before releasing code that needs them:

- `npx supabase db push --remote --dry-run` shows what would be applied.
- `npx supabase db push --remote` applies it.

`supabase/tests` checks the rules as a logged-out visitor, a non-member and a member.

## Login settings

These are set in the Supabase dashboard, because they cannot be stored as SQL:

- Authentication, Sign In / Providers: "Allow new users to sign up" is off.
- Authentication, Sign In / Providers, Email: the code has 6 digits and expires after 600 seconds.
- Authentication, Emails: a custom SMTP provider is needed before the templates can be changed. The "Magic link or OTP" template must contain `{{ .Token }}` and no link.
- Authentication, Users: only people added here can log in. Use "Create new user" with a long random password that nobody keeps, and leave "Auto Confirm User" checked. Then set their name in the `profiles` table.
- The page "Toegang", behind the three lines at the top, is only for admins. It turns services on and off for each person, and lets the owner make admins. The owner (`is_owner` in `profiles`) always has everything, which nobody can change in the app. The row "Iedereen" turns a service off for everyone but the owner, and keeps what was chosen for each person. A new service needs a row in `services`, a column in `profiles`, and a line in `private.can_use` and `set_access`.
- Open apps show changes by others at once (`src/data/live.ts`). A trigger on every table, `private.tell_changed`, sends a signal without any details over Supabase Realtime, and the app then gets the latest data. A new table needs this trigger too. If two people change the same expense, the second gets a message instead of overwriting the first (`version` in `expenses`).
- An admin can use the app as a regular user, with "Bekijk als gewone gebruiker" behind the profile icon. The app then sends the header `x-as-member` with every request, and `private.is_admin` and `private.can_use` ignore the admin rights for it. Nothing changes in `profiles`. New rules must use these two functions and not read `is_admin` themselves.
- Table Editor, `profiles`: `is_admin` makes someone an admin, who can see, change and delete everything, except answers in a date poll. Others can change every expense on the lists they are on. In a date poll they are on, they can change the name, the people and the dates to choose from, but only their own answers. Buttons that only an admin sees say "(admin)".
- Every saved change to a list is recorded in `trip_log`, by triggers in the database. The people on a settled list can download this record as a text file ("Logboek"). Emptying the trash deletes it.
- Who made a list or date poll can delete it while it has no expenses or answers. Otherwise only an admin can.
- Everyone can have at most ten open lists that they made. Only an admin can reopen a settled list. To change that, change `max_open_trips` in a new migration and `maxOpenTrips` in `src/features/expenses/types.ts`.

## Keeping everything running

`.github/workflows/keep-awake.yml` runs a small query every three days, so Supabase does not pause the project. On the first of each month it also emails the owner a login code, so the Brevo key stays active. The code itself can be ignored. If that email does not arrive, logging in is probably broken for everyone.

- It needs the repository secret `OWNER_EMAIL` (Settings, Secrets and variables, Actions): an address that can log in.
- GitHub stops the schedule after 60 days without changes to the repository. Turn it on again under Actions, "Keep awake".
- The Brevo SMTP key expires on 23 December 2027 at the latest. Make a new one before then and enter it in Supabase.

## Logo

`public/logo.webp` and the icons made from it (`logo-*.png`, `apple-touch-icon.png` and `favicon.png`) are adapted from the [Go Ahead Eagles logo](https://commons.wikimedia.org/wiki/File:Go_Ahead_Eagles_logo_2015-heden.png) by Go Ahead Eagles, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Change made: the text at the top now reads "Diepenveense Lui". The adapted logo is also licensed under CC BY-SA 4.0. Keep the credit (`src/components/LogoCredit.tsx`) on every page that shows the logo, as long as the logo is used.
