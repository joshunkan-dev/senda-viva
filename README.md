# Senda Viva

A cultural Spanish-learning game set across Equatorial Guinea, Guatemala, and Bolivia.

## Live preview

[Play Senda Viva](https://joshunkan-dev.github.io/senda-viva/)

The site is redeployed automatically whenever changes are pushed to the `main` branch. The first deployment may take a few minutes after the repository is published.

Spoken dialogue uses voices available in the visitor's browser. Ximena prefers an available Spanish voice with a feminine name; if none is identifiable, the browser's first Spanish voice is used.

## Run locally

```sh
npm ci
npm run dev
```

## Production build

```sh
npm run build
```

The GitHub Actions workflow builds the game and publishes it to GitHub Pages.
