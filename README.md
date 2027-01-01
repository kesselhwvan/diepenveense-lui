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
- `src/features/settings`: the push notifications that someone wants, and information about the app
- `src/features/notices`: the notices, on the page behind the profile icon
- `src/features/groups`: what lists and date polls share: people, the lock, the overview and the trash
- `src/login`: the login screen
- `src/data`: the data layer, the only code that talks to Supabase. `store.ts` keeps the data ready, so pages show at once and are then brought up to date. The phone remembers it until logging out. `saveExpense.ts` first keeps a new expense on the phone and then sends it, so adding also works without a connection. The app chooses the id, and `save_expense` with version 0 never adds the same id twice.
- `src/snapshot.ts`: shows the last screen at once while the app starts, together with the script in `index.html`
- `src/update.ts`: finds and shows new versions of the installed app
- `src/styles/theme.css`: colors, fonts and spacing
- `vite.config.ts`: the base path (`/` on a custom domain), app name and icons

## How costs are split

This is what `src/features/expenses/balances.ts` does. All amounts are whole cents, so nothing gets lost by rounding.

```mermaid
flowchart LR
    A["<b>1. Split</b><br/>each expense<br/>into shares"] --> B["<b>2. Balance</b><br/>paid minus share,<br/>for each person"] --> C["<b>3. Settle</b><br/>who pays<br/>whom"]
    linkStyle default stroke:#8a8780,stroke-width:2px
    classDef step fill:#ffd600,stroke:#1d1d1b,color:#1d1d1b
    class A,B,C step
```

An example with four people and three expenses:

| Expense | Paid by | Amount | Anna | Bram | Cas | Daan |
|---|---|--:|:-:|:-:|:-:|:-:|
| House | Anna | €200.00 | 1× | 1× | 1× | 1× |
| Drinks | Bram | €35.00 | 1× | 2× | 4× | 0× |
| Dinner | Cas | €200.00 | 0× | 1× | 1× | 1× |

### 1. Split each expense

Divide the amount by the total number of parts, and give everyone as many parts as they count. Someone with 0× does not pay along. Percentages work the same way: 25% is 25 of 100 parts.

```mermaid
flowchart LR
    D["<b>Drinks €35.00</b><br/>1 + 2 + 4 = 7 parts<br/>€5.00 for each part"]
    D -->|"1 × €5.00"| DA["Anna €5.00"]
    D -->|"2 × €5.00"| DB["Bram €10.00"]
    D -->|"4 × €5.00"| DC["Cas €20.00"]
    D -.->|"0×"| DD["Daan €0.00"]
    linkStyle default stroke:#8a8780,stroke-width:2px
    classDef expense fill:#ffd600,stroke:#1d1d1b,color:#1d1d1b
    classDef person fill:#ffffff,stroke:#66645f,color:#1d1d1b
    class D expense
    class DA,DB,DC,DD person
```

If an amount does not divide exactly, everyone's share is first rounded down. The cents that are left go to people drawn by lot, one cent each, so it is not always the same person who pays more.

```mermaid
flowchart LR
    E["<b>Dinner €200.00</b><br/>3 parts"] --> F["Round down<br/>3 × €66.66"] --> G["2 cents left<br/>draw 2 of 3 people"]
    G -->|"+ €0.01"| EB["Bram €66.67"]
    G -->|"no extra cent"| EC["Cas €66.66"]
    G -->|"+ €0.01"| ED["Daan €66.67"]
    linkStyle default stroke:#8a8780,stroke-width:2px
    classDef expense fill:#ffd600,stroke:#1d1d1b,color:#1d1d1b
    classDef person fill:#ffffff,stroke:#66645f,color:#1d1d1b
    class E,F,G expense
    class EB,EC,ED person
```

The lots are drawn when an expense is saved. They are only drawn again if the amount or the division changes.

### 2. Add up the balance

The balance (the tab "Balans") is everything a person paid, minus all their shares:

| | Paid | House | Drinks | Dinner | Balance | |
|---|--:|--:|--:|--:|--:|---|
| Anna | €200.00 | −€50.00 | −€5.00 | | **+€145.00** | 🟢 gets money back |
| Bram | €35.00 | −€50.00 | −€10.00 | −€66.67 | **−€91.67** | 🔴 owes money |
| Cas | €200.00 | −€50.00 | −€20.00 | −€66.66 | **+€63.34** | 🟢 gets money back |
| Daan | €0.00 | −€50.00 | | −€66.67 | **−€116.67** | 🔴 owes money |

All balances together are always exactly zero, because every amount that someone paid is fully divided into shares.

### 3. Settle

The largest debt goes to the largest credit first (the tab "Verrekening"). Whoever reaches zero is done, and the next in line takes over, until everyone is at zero.

```mermaid
flowchart LR
    SD["Daan<br/><b>−€116.67</b>"] -->|"1. pays €116.67"| SA["Anna<br/><b>+€145.00</b>"]
    SB["Bram<br/><b>−€91.67</b>"] -->|"2. pays €28.33"| SA
    SB -->|"3. pays €63.34"| SC["Cas<br/><b>+€63.34</b>"]
    linkStyle default stroke:#8a8780,stroke-width:2px
    classDef owes fill:#fbe3e9,stroke:#c10230,color:#1d1d1b
    classDef gets fill:#dff0e5,stroke:#1c7040,color:#1d1d1b
    class SD,SB owes
    class SA,SC gets
```

1. Daan owes the most and Anna gets the most. Daan pays everything to Anna, who still gets €28.33.
2. Bram is next, and first pays Anna the €28.33.
3. Bram pays the other €63.34 to Cas. Everyone is at zero.

This needs at most one payment fewer than there are people: 3 for these four, and 12 for a group of 13.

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

## Push notifications

`npm run setup-push` sets them up, once, after applying the migrations. It makes the keys, stores them in Supabase as the secret `VAPID_KEYS`, and puts the Edge Function `supabase/functions/push` online. Run it again after a change to that function; the keys then stay the same. Until it has run, the app does not mention push notifications.

A new notice starts `private.start_push`, which calls the Edge Function with a random, one-time number. The function collects the messages with that, encrypts each one for one phone, and sends it to the service of Apple, Google, Mozilla or Microsoft. They cannot read it. Phones that no longer exist are forgotten.

A phone only allows notifications after a tap on "Aanzetten". An iPhone needs iOS 16.4 and the app on the home screen. If nothing arrives, look in the Supabase dashboard at the logs of the function and at the table `net._http_response`.

## Login settings

These are set in the Supabase dashboard, because they cannot be stored as SQL:

- Authentication, Sign In / Providers: "Allow new users to sign up" is off.
- Authentication, Sign In / Providers, Email: the code has 6 digits and expires after 600 seconds.
- Authentication, Emails: a custom SMTP provider is needed before the templates can be changed. The "Magic link or OTP" template must contain `{{ .Token }}` and no link.
- Authentication, Users: only people added here can log in. Use "Create new user" with a long random password that nobody keeps, and leave "Auto Confirm User" checked. Then set their name in the `profiles` table.
- The page "Toegang", behind the three lines at the top, is only for admins. It turns services on and off for each person, and lets the owner make admins. The owner (`is_owner` in `profiles`) always has everything, which nobody can change in the app. The row "Iedereen" turns a service on or off for everyone but the owner at once, after which each person can still be changed. A new service needs a row in `services`, a column in `profiles`, and a line in `private.can_use` and `set_access`.
- Open apps show changes by others at once (`src/data/live.ts`). A trigger on every table, `private.tell_changed`, sends a signal over Supabase Realtime, and the app then gets the latest data. The signal says only which open app made the change (a random text), so that app does not ask twice. While signals arrive, a page does not ask for data again that is less than 30 seconds old. A new table needs this trigger too. Only one person at a time can have an expense open to change it (`expense_editors`). A phone that is gone lets go after 50 seconds; `version` in `expenses` then still keeps an old version from being saved.
- People on a list sign off with "Ik ben klaar met invullen" (`ready` in `trip_members`). That is possible before there are any expenses too, and is undone for who adds one after that. Settling is always possible, but asks first if someone has not signed off. Reopening a list clears it.
- The profile page shows `notices`, which triggers in the database write: when someone adds you, when everyone has signed off, and when a list is settled. Notices that are read go after 60 days.
- Every notice also goes to phones as a push notification, if someone turned that on there and chose that kind, both on the page "Instellingen" behind the gear. A row in `push_kinds` means that this person wants it; at first nobody gets anything. "Nieuwe uitgave" also gives no notice in the app to who did not choose it.
- An admin can use the app as a regular user, with "Bekijk als gewone gebruiker" on the page behind the profile icon. The app then sends the header `x-as-member` with every request, and `private.is_admin` and `private.can_use` ignore the admin rights for it. Nothing changes in `profiles`. New rules must use these two functions and not read `is_admin` themselves.
- Table Editor, `profiles`: `is_admin` makes someone an admin, who can see, change and delete everything, except answers in a date poll. Others can change every expense on the lists they are on. In a date poll they are on, they can change the name, the people and the dates to choose from, but only their own answers. Buttons that only an admin sees say "(admin)".
- Every saved change to a list is recorded in `trip_log`, by triggers in the database. The people on a settled list can download this record as a text file ("Logboek"). Emptying the trash deletes it.
- In a date poll, a choice can last several days, such as a weekend (`days` in `poll_dates`). An empty `available` in `poll_answers` means maybe. The dates are chosen when the poll is made and cannot change after that. Who made the poll, or an admin, picks the final date.
- Who made a list or date poll can delete it while it is not locked and has no expenses or answers. Otherwise only an admin can.
- Everyone can have at most ten open lists that they made. Only an admin can reopen a settled list. To change that, change `max_open_trips` in a new migration and `maxOpenTrips` in `src/features/expenses/types.ts`.

## Keeping everything running

`.github/workflows/keep-awake.yml` runs a small query every three days, so Supabase does not pause the project. On the first of each month it also emails the owner a login code, so the Brevo key stays active. The code itself can be ignored. If that email does not arrive, logging in is probably broken for everyone.

- It needs the repository secret `OWNER_EMAIL` (Settings, Secrets and variables, Actions): an address that can log in.
- GitHub stops the schedule after 60 days without changes to the repository. Turn it on again under Actions, "Keep awake".
- The Brevo SMTP key expires on 23 December 2027 at the latest. Make a new one before then and enter it in Supabase.

## Logo

`public/logo.webp` and the icons made from it (`logo-*.png`, `apple-touch-icon.png` and `favicon.png`) are adapted from the [Go Ahead Eagles logo](https://commons.wikimedia.org/wiki/File:Go_Ahead_Eagles_logo_2015-heden.png) by Go Ahead Eagles, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Change made: the text at the top now reads "Diepenveense Lui". The adapted logo is also licensed under CC BY-SA 4.0. Keep the credit (`src/components/LogoCredit.tsx`) on every page that shows the logo, as long as the logo is used.
