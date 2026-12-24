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
   | Allabaksh | `super_admin` | Full: Leads (CRM) + Website content + Updates |
   | Ayesha | `admin` | Full: Leads (CRM) + Website content + Updates |
   | Support | `content` | Website content + Updates only (no lead data) |

   Access is enforced by database row-level security, not just by hiding tabs.
   After this first setup, the Super Admin manages people from the admin
   page itself (**Users & access** tab): **create a new user** (name, email,
   temporary password), change a role (for example Support from Content to
   Admin), pick a group (All Access, Leads Team, Leads + Content, Content Team, Content Only, Updates Only, or Custom) and tick exactly which tabs/features each person can use (Leads,
   Website content, Updates & news, Users & access), or remove access.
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
