# AES Empowers website: setup order

1. Upload this folder to a NEW GitHub repository (main branch).
2. In AWS Amplify, create a new app from that repository, branch main.
3. Wait for the build to show Succeeded (it runs the migrations and publishes the site).
   - If the live site does not change after a successful deployment, check
     **Deployments > Active deployment**: auto-promotion may be off. Promote the
     newest deployment, or enable auto-promote for the production environment.
4. Authentication > Users: create the 3 users (Add user, set password) and make
   sure each one is **verified/active** (unverified users cannot sign in):
   - Allabaksh — allabaksh.s.win@gmail.com
   - Ayesha — ayesha.s@aesempowers.com
   - Support — support@aesempowers.com
5. Copy each user's ID (the long string under their email) into
   `database/2_add_staff_users.sql`, then run it in the SQL Editor
   (production branch). This sets their access level in `public.staff`:

   | Person | Role | Access |
   | --- | --- | --- |
   | Allabaksh | `super_admin` | Full: Leads (CRM) + Website content + Updates + Invoices |
   | Ayesha | `admin` | Full: Leads (CRM) + Website content + Updates + Invoices |
   | Support | `content` | Website content + Updates only (no lead data) |

   Access is enforced by database row-level security, not just by hiding tabs.
   After this first setup, the Super Admin manages people from the admin
   page itself (**Users & access** tab): **create a new user** (name, email,
   temporary password), change a role (for example Support from Content to
   Admin), pick a group (All Access, Leads Team, Leads + Content, Content Team, Content Only, Updates Only, or Custom) and tick exactly which tabs/features each person can use (Leads,
   Website content, Updates & news, Invoices, Users & access), or remove access.
   Tab choices are enforced by database row-level security. The Super Admin
   cannot change or remove their own access from the page, so they cannot
   lock themselves out.
6. Open /admin.html on the new site, sign in as each user, and check:
   - Allabaksh/Ayesha see Leads, Website content and Updates.
   - Support sees Website content and Updates only.
7. Submit a test enquiry from the contact page; it should appear in the CRM.
8. Only then point the custom domain at this app.

## Exports and reports

In **Leads (CRM)**, the export buttons use the current search/filters:
**Export Excel** (.xlsx) and **PDF report** (summary counts
by status/interest, follow-ups due, and the lead list).

## Dashboard

The admin opens on a **Dashboard** tab: greeting, lead totals (today / this
week / untouched / follow-ups due / won), leads by status and interest,
follow-ups due, recent leads, recent updates, and quick actions. It only
shows data for the tabs that person is allowed to access, so Content users
see updates and quick actions without any lead data.

## Manual leads and photos

Any staff member can add a lead manually (**+ Add lead manually** on the
Dashboard and in Leads) for phone/WhatsApp/walk-in enquiries; viewing the
CRM still needs the Leads tab. Photo uploads in Website content and Updates
are resized/compressed in the browser and stored with the content, so they
work without a separate storage bucket.

## Invoices

Run `migrations/20261225160000_invoices.sql` and then
`migrations/20261226090000_invoice_supply_date.sql` once in the SQL Editor
(production branch), then deploy/promote the site so the new admin code is
the Active deployment. This adds the **Invoices** tab and the `invoices`
permission:

- Super Admin always has it. Admin gets it by default (including admins
  who already had a tick-list — the migration appends it for them).
- Content/Support does **not** get it unless the Super Admin ticks
  **Invoices** for them in Users & access (All Access group includes it).
- Access is enforced by row-level security (`has_feature('invoices')`),
  not just by hiding the tab.

**VAT status:** AES is not VAT registered yet (registration in progress),
so PDFs are titled **INVOICE** (not Tax Invoice), print no TRN, and VAT
defaults off — do not charge VAT or print the Corporate Tax TRN as a VAT
TRN. The supplier block (legal name, address, licence info) and VAT status
are editable in **Invoices > Supplier / VAT settings** (stored in the
`invoice_settings` table, invoices-permission only). When the VAT
certificate arrives, switch **VAT registered** on there and enter the VAT
TRN: PDFs then become **TAX INVOICE** with the supplier TRN, a per-line
VAT % column and a Taxable amount line, and VAT defaults on for new
invoices. No code change needed.

In the tab: create an invoice (client details, items, fixed-amount
discount in AED, VAT 5% on/off, issue date, date of supply, due date,
notes). Invoice numbers
are automatic (`AES-YYYY-NNNN`). Download the AES-branded PDF, then share
it: the WhatsApp/email buttons open a ready-written message — attach the
downloaded PDF manually, as WhatsApp links cannot attach files. Search by
client/invoice number/phone/email and filter by status (Draft, Sent,
Partially Paid, Paid, Overdue — the last three are worked out from
payments and the due date). Summary cards show total invoiced, total
paid, outstanding and VAT collected (VAT counted in proportion to how
much of each invoice has been paid). Record part/full payments with
method and reference, and upload the payment proof / VAT receipt PDF or
image (max about 1.5 MB) to keep with the payment for reference.

## CRM Phase 1 (richer leads)

Run `migrations/20261226140000_crm_phase1.sql` once in the SQL Editor
(production branch). It is idempotent (safe to re-run) and does not change
row-level security: the existing leads policies already cover the new
columns. Until it is run, the admin still saves core lead fields and shows
"Run CRM setup SQL to save commercial details" instead of failing.

Each lead now has, in the Add/Edit lead form:

- **A. Client information** — client name (required), company, designation,
  phone/WhatsApp (required), email, lead source dropdown.
- **B. Business opportunity** — AES business vertical (required: EdTech,
  Community Clubs & Chapters, Events & Marketing, Milestones, Podcast Chai
  Shai, Web Services, Ventures, CSR, Other), specific project/package,
  website interest, sales stage (New lead, Contacted, Interested, Qualified,
  Demo booked, Connect in future, Won, Lost — kept in sync with the existing
  status list, which gained Interested and Connect in future), and lead
  temperature (Hot/Warm/Cold).
- **C. Commercial details (AED)** — original package price, amount quoted,
  final confirmed amount, amount received; outstanding (final − received)
  and discount (original − final) are calculated automatically. Payment
  terms (Full payment / Instalments / Recurring), payment due date, and
  instalment count/amount (amount auto-filled from outstanding ÷ count if
  left blank).

Existing leads can be fully edited (**Edit** in the list, or **Edit lead**
inside a lead). The list shows vertical/project, temperature and a
commercial summary, with vertical and temperature filters; summary cards
add Hot leads, Won value and total Outstanding. Excel/PDF exports include
the new fields (vertical/project, stage, temperature and the commercial
summary) for the current filters.
