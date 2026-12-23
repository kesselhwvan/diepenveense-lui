# Friends app

Private PWA built with React, TypeScript, Vite and Supabase.

The app is for a group of about 13 friends and will contain several features. The first is holiday cost splitting, similar to Wie Betaalt Wat: friends go on a trip together, record what each person paid, and the app calculates who owes whom. The other features have not been chosen yet. Leave room for them, but do not build or invent them.

The owner does not want to write code. Do the coding, explain manual steps (dashboards, DNS) one at a time in plain language, and ask before making a decision listed under "Open questions".

## Decided

- Progressive web app (PWA) that can be added to the home screen.
- Front end: React and TypeScript, with Vite and the Vite PWA plugin.
- Backend: Supabase free tier, using the official JavaScript library. No server of our own.
- Hosting: GitHub Pages, built and published by a GitHub Action on every push.
- One PWA for Android and iPhone. No app store versions.
- All text the user sees is in Dutch, with Dutch number and date formats. Code, comments and documentation stay in English.
- Text only. No receipt photos or other file uploads.
- Versioning starts at 0.0.1 in `package.json`.
- Everything needed to rebuild the app, including all SQL, lives in the repository.
- Speed matters most: open the app, pick the service and trip, type the amount, done. Nobody should have to wait for someone else's approval.

## First version: basic layout

Build this first. It is a rough starting point for the owner to modify, so keep it simple and do not polish it.

- The home screen has the heading "Diensten" (Services).
- Below it is a list of services with one item: "Kosten delen" (cost splitting), the Wie Betaalt Wat-style feature. Use this as a working name and do not copy the name, logo or design of Wie Betaalt Wat.
- Tapping the service opens its own page, with a way back to Services.
- That page has a basic layout: a list of trips, a trip page with its expenses and balances, and a form to add an expense.
- Use made-up sample data from the data layer. Do not connect Supabase or build login yet.
- Define the services in one list in the code, so adding a service means adding one entry and one feature folder.
- Design for phones first, with plain styling and small, clearly named components. Keep colors, fonts and spacing in one place so they are easy to change.
- Stop after this version and let the owner review it before continuing.

## Login

- Once login is built, the first screen is a login page asking only for an email address. No passwords.
- Supabase emails a six-digit code, valid for 10 minutes, which the user types into the app. After login, the user sees the Services screen.
- Only addresses the owner has added in the Supabase dashboard can log in. Everyone else is refused.
- Implementation: `signInWithOtp` with `shouldCreateUser: false`, then `verifyOtp`.
- Dashboard settings: disable new sign-ups, set code length to 6 and expiry to 600 seconds, and change the email template to show `{{ .Token }}` instead of a link.
- Show the same neutral message whether or not an address is registered.
- Users stay logged in between visits and after app updates.
- Real use requires a custom SMTP provider (such as Resend or Brevo) and a verified domain. The built-in Supabase email is for testing only.

## First feature: cost splitting

- Create a trip.
- Any member of a trip can add other friends to it immediately.
- Friends can add themselves to a trip.
- Add an expense: who paid, how much, and who shares it.
- Show balances and who owes whom. Calculate these in the app; do not store them.

## Code structure

- Give each feature its own folder, such as `src/features/expenses`, with its own screens and logic. Login, profiles, navigation and shared components stay outside the feature folders.
- Each new feature gets its own tables, migrations and security rules.
- Put every database and login call in a small data layer in `src/data`, with one file per feature. React components must never import or call Supabase directly.
- The data layer returns the app's own TypeScript types, not Supabase-specific ones.
- Put the balance and settlement calculations in their own TypeScript file with no database or React code, and cover them with unit tests.
- Keep all SQL for tables, functions and security rules in `supabase/migrations`. Never change the database only through the dashboard.
- Record dashboard settings that cannot be stored as SQL, such as the login settings, in `README.md`.

## Database changes and publishing

- The app never creates or changes tables itself.
- Each database change is a new SQL file made with `supabase migration new <name>`. Never edit a migration that has already been applied.
- `supabase db push` applies the migrations that have not run yet. It requires a one-time `supabase login` and `supabase link`.
- `npm run dev` shows the app locally and `npm run build` creates the website files.
- `git push` triggers the GitHub Action that builds and publishes the site. Apply required migrations before publishing code that depends on them.

## Suggested database design

The conversation settled on trips, members and expenses. Two supporting tables are suggested here:

- `profiles`: user ID and display name, so friends can be picked by name
- `trips`: name, creator
- `trip_members`: trip, user
- `expenses`: trip, payer, amount, description, date
- `expense_shares`: expense, user, share of the amount

Store money as whole cents, never as floating-point numbers. Shares must add up exactly to the expense amount.

## Security rules

- Enable Row Level Security on every table. Logged-out visitors can read nothing.
- Only trip members can read or add expenses for that trip.
- Users can add themselves to a trip. Existing members can add anyone.
- The creator must become the first member automatically when a trip is created.
- A policy on `trip_members` that queries `trip_members` causes infinite recursion. Use a `security definer` helper function for the membership check.
- Test the rules as a logged-out visitor, a non-member and a member.
- Only the publishable (anon) key may appear in the app. Never commit the secret (service role) key, SMTP credentials or friends' email addresses.

## Hosting details

- Develop on the free `username.github.io/repository` address first. Make the Vite base path easy to change, because it becomes `/` on a custom domain.
- GitHub Pages has no server-side routing, so use hash-based routes or a `404.html` fallback.
- Make the PWA update automatically when a new version is published, without losing a half-typed expense.
- Connect the domain before friends start using the app. A new domain logs everyone out and requires reinstalling the PWA. Update the site URL and redirect URLs in Supabase too.
- Free Supabase projects pause after about a week without activity. Add a scheduled GitHub Action that queries the database every few days. GitHub disables scheduled workflows in public repositories after 60 days without repository activity; re-enable them in the Actions tab.
- The app stores names, email addresses and expenses, which are personal data. Choose an EU region for Supabase and collect nothing else.

## Open questions for the owner

1. Exact domain spelling. `diepeveenselui.nl` was used most often, but it was also spelled other ways. It has not been bought as far as this brief records.
2. Should the app live on the main domain or a subdomain?
3. To join a trip themselves, friends must be able to find it. Can every logged-in friend see all trip names, with expenses visible only to members, or should joining need a code?
4. Who can edit or delete an expense: only the person who added it, or any trip member?
5. Are expenses always split equally, or are custom amounts needed?
6. Is euro the only currency?
7. Which features should follow cost splitting?

## Build order

1. Set up the React, TypeScript, Vite and PWA project and publish it to GitHub Pages.
2. Build the basic layout with sample data, then stop for the owner's review.
3. Guide the owner through creating the Supabase project.
4. Write the migrations and security rules, then test them.
5. Build login, testing with the owner's own address.
6. Replace the sample data with Supabase and finish trips, members, expenses and balances. Test the calculations, including rounding.
7. Guide the owner through the domain, DNS and email provider.
8. Add the friends' addresses in Supabase and invite them to use the app.

The open questions do not block steps 1 and 2. Ask them before step 4.
