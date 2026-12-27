# TheJobInfo

TheJobInfo is a job-listing and career-guidance site with a React/Vite frontend, Express/Mongoose backend, and a separate React admin application.

## Local development

Use Node.js 20 or later. Each app has one local `.env` file and no `.env.example` duplicate:

### Backend

Check `Backend/.env` for `MONGO_URI` and a private `JWT_SECRET`. Keep any existing credentials there; do not copy them into source control. From `Backend/`, run `npm install`, `npm test`, then `npm start`. Create the first admin with `npm run create:admin`. If you forget the admin username or password, run `npm run reset:admin-password`; it lists usernames and interactively resets the selected account's password.

Google sign-in is required by default. Set `GOOGLE_SIGN_IN_REQUIRED=false` in the backend environment to let visitors use the site without a login prompt; Google sign-in remains available for account features. In Google Cloud, register these authorized JavaScript origins:

- `http://localhost:5173`
- `https://thejobinfo.in`

Register these authorized redirect URIs:

- `http://localhost:4000/auth/google/callback`
- `https://dcoder-backend.onrender.com/auth/google/callback`

Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, and `FRONTEND_URL` in the backend environment. Use the local callback and `http://localhost:5173` for local development; use the production callback and `https://thejobinfo.in` in production. `JWT_SECRET` is also required to sign user sessions. When `GOOGLE_SIGN_IN_REQUIRED=true` (or unset), the frontend checks the HTTP-only session cookie and shows a required sign-in dialog after one second if the visitor is signed out. When it is `false`, visitors can use public site features without signing in. Google sign-in starts only when the visitor clicks the button, then returns them to their original path and query.

The backend stores Google account details and signed-in user activity in MongoDB: saved jobs and application statuses, job-alert preferences, completed cheat sheets, and roadmap checklist progress. This data syncs across devices. Theme and consent preferences remain local. Admins can view accounts, deactivate/reactivate accounts, and permanently remove an account with its stored activity. Job-alert preferences do not currently send notifications.

For production, serve the API on a custom domain under the same site as the frontend (for example, `api.thejobinfo.in`) so browsers allow the credentialed session cookie. Set `FRONTEND_URL` to the canonical frontend origin and include both frontend and API origins in `CORS_ORIGINS`.

The server listens on port 4000 by default. To load local learning demos, run `npm run seed:learn` from `Backend/` after configuring the local database URI. Public job/blog reads and the health endpoint remain public; admin mutations and private contact/newsletter reads require `Authorization: Bearer <token>`.

### Frontend

`Frontend/.env` points to the local backend at `http://localhost:5173`. Set the contact and channel values if you have the correct owner-provided URLs. From `Frontend/`, run `npm install`, `npm run dev`, or `npm run build`.

### Admin

`Admin/.env` points to the local backend at `http://localhost:3006`. From `Admin/`, run `npm install`, then `npm start` for development or `npm run build`. Sign in at `/login` (the legacy `/Adminlogin` path redirects there); the token is kept in `localStorage` so the admin session survives page reloads.

## Environment configuration

- Each app reads its own `.env`: `Backend/.env`, `Frontend/.env`, and `Admin/.env`.
- Learn backend flags (add these to `Backend/.env` if you want to override their defaults; no values are required for local development):
  - `LEARN_ADS_ENABLED=false` — Learn ad slots stay hidden unless explicitly set to `true`.
  - `LEARN_AI_MAX_PER_DAY=5` — maximum roadmap AI drafts per day.
- AI provider keys, Telegram credentials, Cloudinary credentials, and `SYNC_SECRET` may remain blank until those optional integrations are configured. The values for these credentials must come from their providers.
- Telegram channel posts are scheduled daily at 06:30 (social links) and 18:30 (fresher, experienced, internship, and dual-level jobs) India time. Configure `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHANNEL_ID`; social links and two sponsored destinations can be overridden with the `TELEGRAM_SOCIAL_*_URL` and `TELEGRAM_SPONSORED_LINK_1/2` variables shown in `Backend/.env.example`. Job-roundup eligibility uses the employer's `postedAt` date in India time and includes direct employer application URLs. Sponsored destinations are explicitly labeled as sponsored and placed among the daily jobs. Roundups exceeding Telegram's message limit are sent as consecutive messages.
- Scheduled Telegram posting uses an in-process cron scheduler; run a single backend instance to avoid duplicate posts.
- The backend rotates across comma-separated `GEMINI_API_KEYS`, `GEMINI_API_KEY`, and `GEMINI_BACKUP_API_KEY` when a key is on quota cooldown. `GROQ_API_KEY` is used when Gemini keys are unavailable or fail.
- Jobs whose AI enrichment fails are retained in a private MongoDB retry queue and retried on later syncs. They are not added to public listings until their generated content passes validation.
- The backend importer accepts optional `FRESHER_RATIO` (default `0.9`) and `MIX_WINDOW` (default `50`) settings to control the fresher/experienced mix over recent imported jobs.
- Never commit `.env` files, API keys, passwords, or JWT secrets.

## Deployment

- Frontend: `https://dcoder-7vi1.onrender.com`
- Backend: `https://dcoder-backend.onrender.com`
- Admin: `https://dcoder-admin-page.onrender.com`
- Set the frontend's `VITE_API_BASE_URL` to the backend URL and `VITE_SITE_URL` to the frontend URL in Render's environment settings.
- Set the Admin's `REACT_APP_API_BASE_URL` to the backend URL in Render's environment settings.
- Set the backend's `CORS_ORIGINS` to `https://dcoder-7vi1.onrender.com,https://dcoder-admin-page.onrender.com`, and configure all backend secrets and database settings in Render's environment settings.
- Keep production secrets in the hosting provider's environment settings, not in this repository.
- Keep production secrets in the hosting provider's environment settings, not in this repository.

## Maintenance scripts

Run scripts from `Backend/` with a configured database URI:

- `npm run seed:learn` — idempotently upsert 12 languages, three demo roadmaps, and six demo cheat sheets with CSS-rendered placeholder pages. Demo resources are excluded from the Learn sitemap and marked noindex.
- `node scripts/createAdmin.js` — create an administrator without passing a password on the command line.
- `node scripts/dedupeJobs.js --dry-run` — inspect duplicate candidates. Use `--apply` only after reviewing the output.
- `node scripts/backfillLevels.js --dry-run` — inspect normalized city, level, work mode, and dedupe metadata. Use `--apply` only after reviewing the output.
- `node scripts/regenerateJobContent.js --dry-run --limit 10` — preview generated summaries, preparation guides, and FAQs for active jobs with missing content. Review the output before using `--apply`.
- `npm run seed:articles` — validate article JSON files and preview a draft-only import. Add `-- --apply` to insert missing drafts; existing slugs are skipped and drafts remain unpublished.

## AdSense launch checklist

- Confirm a working domain email and owner-provided social/contact links.
- Review and publish at least 25 substantial original articles.
- The repository includes a 30-topic editorial plan and one long-form draft; the other 29 topics still require original drafts and editorial review.
- Complete and review About, Editorial Policy, Privacy, Contact, Terms, and Disclaimer content.
- Submit `https://thejobinfo.in/sitemap.xml` in Search Console and verify `ads.txt`.
- Check broken links, page usefulness, accessibility, and mobile layouts.
- Re-apply only after review. AdSense approval is not guaranteed. Keep `siteConfig.ads.enabled` false until the owner has approval and has configured ad slots and consent requirements.
