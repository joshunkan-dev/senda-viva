# Senda Viva

A cultural Spanish-learning game set across Equatorial Guinea, Guatemala, and Bolivia.

## Live preview

[Play Senda Viva](https://joshunkan-dev.github.io/senda-viva/)

The site is redeployed automatically whenever changes are pushed to the `main` branch. The first deployment may take a few minutes after the repository is published.

Spoken dialogue uses voices available in the visitor's browser. Ximena prefers an available Spanish voice with a feminine name; if none is identifiable, the browser's first Spanish voice is used.

## Gameplay notes

Earn all three regional passport stamps and at least 400 pronunciation points to win. Spoken responses must reach 80% accuracy before they can be submitted; low-accuracy attempts can be retried. Pronunciation points are earned even when declining a guide's invitation. English translations of guide dialogue are visible by default, while response translations are optional.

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
