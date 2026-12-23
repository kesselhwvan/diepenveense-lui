# Friends app

Private web app for a group of friends. The current version is a basic layout with made-up friends. Lists and expenses disappear when the page reloads.

## Commands

- `npm install` installs what the app needs. Run it once after downloading the code.
- `npm run dev` shows the app locally.
- `npm test` checks the calculations.
- `npm run build` creates the website files in `dist`.

## Where things are

- `src/services.ts`: the list on the Services ("Diensten") screen
- `src/features/expenses`: the cost splitting screens and calculations
- `src/data`: the data layer, currently with made-up friends and no database
- `src/styles/theme.css`: colors, fonts and spacing
- `vite.config.ts`: the base path (`/` on a custom domain), app name and icons

## Publishing

Every push to `main` runs `.github/workflows/publish.yml`, which tests, builds and publishes the site to GitHub Pages.

This needs one setting, made once: on GitHub, open Settings, then Pages, and set Source to "GitHub Actions".
