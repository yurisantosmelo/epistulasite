# EpistulaMail Website

Public landing page and blog for [EpistulaMail](https://github.com/yurisantosmelo/epistulamail) (`epistulamail.com`), built as static HTML/CSS/JS with zero runtime third-party requests, no cookies, and no tracking.

## Local development

Install the `@fontsource` font packages once, then build and serve:

```powershell
pnpm install
pnpm dev   # http://localhost:4321
```

Or build once into `dist/`:

```powershell
pnpm build
```

## Structure

- `index.html`, `blog*.html`, `privacy.html`, `terms.html`, `google-account.html`: English pages at the site root.
- `pt-br/`: Portuguese (pt-BR) twin pages.
- `styles/`: `tokens.css`, `components.css`, and `icons.svg`.
- `site.css`, `site.js`, `ascii.js`, `theme.js`: site-specific styles and scripts.
- `vercel.json`: clean-URL rewrites and security headers (including CSP).

## Deployment (Vercel)

`.github/workflows/deploy.yml` builds and deploys to Vercel via the Vercel CLI (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`). Push to `main` deploys to production; pull requests deploy previews.
