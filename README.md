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

Pushing or merging to `main` does not change the website. Only a version tag such as `v0.0.2` runs `.github/workflows/publish.yml`, which tests, builds and publishes the site to GitHub Pages.

To release, get the latest `main` and raise the version:

- `git switch main`
- `git pull`
- `npm version patch`

`npm version patch` turns 0.0.1 into 0.0.2. Use `minor` for 0.1.0 or `major` for 1.0.0. It first runs the tests and a build, then changes the version, commits, tags and pushes. The push publishes the site.

This needs two settings, made once on GitHub:

- Settings, Pages: set Source to "GitHub Actions".
- Settings, Environments, `github-pages`: under "Deployment branches and tags", add a tag rule `v*`.
