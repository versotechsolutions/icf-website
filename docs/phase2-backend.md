# Phase 2: backend and database

The API lives in `server/`, a separate Node.js project beside the website. The public conference lists, event details, registration, and the admin sign-in, registrations, payments, dashboard and reports use it; the other modules still use the website's own data until they are connected (see [Connecting the website](#connecting-the-website)).

## Setup

Requirements: Node.js 20.12+ and a Neon project.

```bash
cd server
npm install
cp .env.example .env         # then paste the Neon pooled connection string into DATABASE_URL
npm run db:check             # confirms the connection
npm run db:migrate           # creates or updates the tables
npm run db:seed -- --sample  # subject areas, countries, fees, email templates + sample conferences
npm run admin:create -- name@example.com "Full name"
npm run dev                  # http://localhost:4000/api/health
```

For the live database, run `npm run db:seed` without `--sample`. All of these commands are safe to run again. Running `admin:create` for an existing email resets that password and signs the account out.

**Passwords:** a signed-in admin can use Change password in the sidebar. "Forgot password?" on the sign-in page emails a link that works once, for 30 minutes. It needs the `SMTP_` settings and `EMAIL_FROM` in `.env` (see `.env.example`); without them, the email is printed in the API terminal during development, and the live server says that reset by email is not available. Set `NODE_ENV=production` on the live server.

**Support inbox:** new registrations and the website forms (Contact, Enquiry, Download brochure, Paper submission with its Word file, Subscribe) are emailed to `SUPPORT_EMAIL`, with Reply-To set to the visitor. Every email, including password links to the admin, is sent from the support mailbox (Hostinger, `smtp.hostinger.com`, port 465). The admin account itself signs in with the ICF official address.

**Website smoke tests:** start the API with `npm run dev:temporary` instead of `npm run dev`. It uses a throwaway database with the sample conferences, so test registrations never reach Neon.

`npm test` runs the API tests against a temporary in-memory PostgreSQL, so it needs no Neon account and never touches real data.

**Changing the database later:** add a new file such as `migrations/002_add_something.sql` and run `npm run db:migrate`. Never edit a file that has already been applied; the migration command refuses to continue if one has changed.

## Structure

```
server/
  migrations/        SQL files, applied in name order
  scripts/           db:check, db:migrate, db:seed, admin:create
  src/
    config/          environment variables, checked at start-up
    db/              connection pool, transactions, migration runner
    routes/          addresses, and which need a signed-in admin
    controllers/     read the request, call a service, send the reply
    services/        business rules and transactions
    repositories/    all SQL, with parameterised queries
    validation/      zod rules for every input
    middleware/      sign-in check, rate limits, error replies
  test/              end-to-end API tests
```

## Database

| Table | Holds | Linked to |
|---|---|---|
| `topics`, `topic_subtopics` | The ten subject areas and their themes | |
| `countries` | Name, web address and continent | |
| `registration_categories` | The six categories and the standard ICF fees | |
| `conferences` | Details, dates, deadlines, venue, description, status | topic, country |
| `conference_fees` | Fees of each conference | conference, category |
| `conference_content` | Highlights, programme and SEO sections, each Draft or Published | conference |
| `participants` | Contact details, one record per person | country |
| `registrations` | Category, fee at the time, paper, status | conference, participant, category |
| `payments` | Bank transfer and its status | registration |
| `payment_status_history` | Who changed a payment, when and why | payment, admin |
| `admin_users`, `admin_sessions` | Accounts (hashed passwords) and sign-ins (hashed tokens) | |
| `email_templates`, `email_notifications` | Editable templates and a record per email | registration |

Rules worth knowing:

- **Fees** come from the database. An amount sent by the browser is ignored.
- **Deadlines** are the admin form's "Early" and "Final registration deadline". They are checked on the server, in the conference's own time zone.
- **Payments** start as Pending. An admin marks them Successful (registration becomes Confirmed), Failed, or Refunded (registration becomes Cancelled).
- **Double submissions** are refused, but one author may register several papers.
- **Conferences with registrations** cannot be deleted.
- **Description and venue** are stored once, on the conference. The admin "About" and "Venue" content tabs edit those same fields.

## API

Errors always look like `{ "error": { "code", "message", "fields"? } }`, where `fields` holds one message per form field. Lists return `{ items, total, page, pageSize, totalPages }`, the same shape the website already uses.

| Method and address | Purpose |
|---|---|
| `GET /api/health` | API and database status |
| `GET /api/topics` | Subject areas with themes |
| `GET /api/conferences` | Listed conferences. Filters: `topic`, `country`, `month`, `continent`, `keyword`, `page`, `pageSize` |
| `GET /api/conference-facets` | Months, countries and topic counts for the filters |
| `GET /api/conferences/:slug` | One conference with fees and published content |
| `POST /api/registrations` | Public registration (also emailed to the support inbox) |
| `POST /api/messages` | Website forms, emailed to the support inbox |
| `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me` | Admin session (HttpOnly cookie) |
| `PUT /api/admin/password`, `POST /api/admin/password/forgot`, `POST /api/admin/password/reset` | Change or reset the admin password |
| `GET /api/admin/summary` | Registration and payment totals for the dashboard and reports |
| `GET`, `POST /api/admin/conferences` | List, create |
| `POST /api/admin/conferences/bulk` | Excel upload, up to 10, all or nothing |
| `GET`, `PATCH`, `DELETE /api/admin/conferences/:id` | Read, edit (only the fields sent), delete |
| `GET /api/admin/conferences/:id/content`, `PUT .../content/:section` | Page content: `highlights`, `programme`, `seo` |
| `GET /api/admin/registrations`, `GET .../:id`, `POST .../:id/cancel` | Registrations |
| `GET /api/admin/payments`, `GET .../:id`, `PATCH .../:id/status` | Payments |
| `GET /api/admin/email-templates`, `PUT .../:id`, `GET /api/admin/email-notifications` | Email templates and records |

## Connecting the website

One module at a time, checking with the smoke tests after each. Page layouts do not change. **Steps 1 to 3, 5, 6 and 9 are done**, with the venue part of step 4 and the dashboard and reports in step 10.

To run the website locally, start the API (`npm run dev` in `server/`) and then the website (`npm run dev` in the main folder). On the live site, `/api` must lead to the API server.

| Step | Website files | What changes |
|---|---|---|
| 1. Base | `vite.config.ts`, new `src/services/api.ts` | Send `/api` to the server during development; one fetch helper |
| 2. Types | `src/types/index.ts` | `isSample` becomes true or false; filter options type |
| 3. Conference lists | `src/services/conferences.ts`, `HomePage`, `ConferencesPage`, `TopicsPage`, `ConferenceFinder`, `RegistrationPage` | Lists, filters, counts and the registration menu come from the API, with loading and "Try again" states |
| 4. Event pages | `EventSiteLayout`, `ConferenceDetailsPage`, `ConferenceSections`, `ProgrammePage`, `VenuePage` | Show the conference's own description, highlights, programme and venue |
| 5. Registration | `RegistrationPage` | Fees and deadlines from the API; submit; show the reference. The bank transfer details are added once ICF supplies them |
| 6. Admin sign-in | `LoginPage`, `AdminLayout` | Real sign-in and sign-out; pages need a session |
| 7. Admin conferences | `AdminData`, `ConferenceFormPage`, `ConferencesPage`, `BulkUploadDialog`, `bulkImport` | Save to the API. The fee table inputs are not yet part of the form's values |
| 8. Admin content | `ContentPage` | Most fields are uncontrolled, so they need form state before they can be saved |
| 9. Admin registrations, payments | `RegistrationsPage`, `PaymentsPage` | API lists; "Mark received" saves |
| 10. Admin overview | `DashboardPage`, `ReportsPage`, `EmailsPage` | API data, with totals from the summary endpoint |
| 11. Clean-up | `src/data/*.sample.ts`, `scripts/smoke-test.mjs` | Move what the seed needs, remove the rest; run the smoke tests against the API |

## Not included

- Payment gateway, CCAvenue and automatic payment checks: outside the agreed scope.
- Sending emails to participants: notifications are recorded as "Queued" only, until an email provider is chosen.
- File uploads (conference images, gallery photographs, programme PDF, paper files): they need a file storage service.
- Contact, enquiry, subscription, brochure and paper submission forms: not in the Phase 2 table list, so they stay as demonstrations for now.
