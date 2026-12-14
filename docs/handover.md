# Handover: running the ICF website

This guide is for International Conference Forum (ICF) and any developer who looks after the website after handover. Technical details of the API are in [phase2-backend.md](phase2-backend.md).

## 1. What the website is made of

| Part | Where it lives | Who owns it after handover |
|---|---|---|
| Code (website and API) | GitHub repository | ICF |
| Database | Neon (PostgreSQL) | ICF |
| Email (support mailbox) | Hostinger, `support@internationalconferenceforum.com` | ICF |
| Hosting (website and API) | The hosting account chosen at launch | ICF, or whoever hosts it for ICF |
| Admin area | `/admin` on the website, signed in with the ICF official address | ICF |

The code contains no passwords. Every secret is a **setting** that is entered on the hosting, never in the code and never on GitHub.

## 2. The settings

On the hosting, open the page called **Environment variables** (the name can differ slightly between providers) and enter:

| Setting | Value | Where to find it |
|---|---|---|
| `NODE_ENV` | `production` | |
| `DATABASE_URL` | The database connection string | Neon dashboard > the project > Connect (pooled connection) |
| `WEB_ORIGINS` | The website address, for example `https://internationalconferenceforum.com` | Links in emails use the first address listed |
| `SMTP_HOST` | `smtp.hostinger.com` | |
| `SMTP_PORT` | `465` | |
| `SMTP_USER` | `support@internationalconferenceforum.com` | |
| `SMTP_PASSWORD` | The support mailbox password | Hostinger > Emails |
| `EMAIL_FROM` | `International Conference Forum <support@internationalconferenceforum.com>` | |
| `SUPPORT_EMAIL` | `support@internationalconferenceforum.com` | The inbox that receives registrations and website forms |

If the hosting is a server you manage yourself rather than a dashboard, put the same lines in a file `server/.env` on that server. Do not add that file to GitHub.

After changing a setting, restart the API.

## 3. Before launch

1. **Database:** in `server/`, with the live `DATABASE_URL`, run `npm run db:migrate` and then `npm run db:seed` (without `--sample`).
2. **Admin account:** `npm run admin:create -- icfofficial5@gmail.com "ICF Administrator"`, then sign in and use **Change password**.
3. **Conferences:** add the real conferences in the admin area under Conferences, one at a time or up to 10 per Excel file. If the database was filled with the sample conferences, they carry a "Sample" label: delete them.
4. **Content:** add the bank transfer details and the other items in [pending-client-items.md](pending-client-items.md).
5. **Check email:** send an enquiry from the Contact page and check that it arrives in the support inbox. Under Email notifications, use **Send test email**.

## 4. At handover

1. Transfer the GitHub repository and the Neon project to ICF's own accounts.
2. ICF changes the passwords of the Neon account, the Hostinger mailbox and the admin area, and turns on two-step verification where offered.
3. In Neon, **reset the database password**. This creates a new connection string: put it in the `DATABASE_URL` setting on the hosting and restart the API. Until this is done, anyone who had the old connection string can still reach the database.
4. If the support mailbox password was changed, update `SMTP_PASSWORD` the same way.

Share passwords in person or through a password manager, never by plain email or chat.

## 5. After launch

| Task | How |
|---|---|
| Add or change conferences, fees, page content, email texts | Admin area; no developer needed |
| Record a bank transfer | Admin > Payment status > Mark received. The participant gets the payment confirmation email |
| Forgotten admin password | "Forgot password?" on the sign-in page; the link goes to the admin email address |
| Change a setting (for example a new mailbox password) | Hosting > Environment variables, then restart the API |
| Change the code | Edit on GitHub, then deploy again on the hosting |
| Change the database structure | Add a new file in `server/migrations/` and run `npm run db:migrate`. Never edit a file that has already been applied |
