# Contributing to reqstool documentation

Thank you for your interest in contributing!

For DCO sign-off, commit conventions, and code review process, see the organization-wide [CONTRIBUTING.md](https://github.com/reqstool/.github/blob/main/CONTRIBUTING.md).

## Prerequisites

- Node.js 22.12+
- npm
- All reqstool repos cloned as siblings (for local build)

## Setup

```bash
git clone https://github.com/reqstool/reqstool-docs.git
cd reqstool-docs
npm install
```

## Build locally

```bash
# Build using local filesystem paths
npm run build:local

# Preview the built site
npm run preview
```

## Smoke test the site

Build the site, then run the Playwright suite (Chromium only) against `docs/build/site`:

```bash
npm run build
npx playwright install chromium
npm run test:site
```

Pull requests run the same build and suite in CI. The site is also published daily, so docs merged in a component repo go live within a day.
