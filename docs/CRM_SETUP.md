# Admin setup: CRM, website content & news (about 15 minutes)

**How it works:** website forms -> Supabase database (leads table) -> `admin.html` dashboard. The site stays static on GitHub Pages.

1. Create a free project at supabase.com.
2. SQL Editor > paste `supabase/schema.sql` > Run.
3. Authentication > Users > **Add user** (email + password) for each team member.
4. Authentication > Sign In / Providers > **disable "Allow new users to sign up"** (important, so only invited staff can log in).
5. SQL Editor, run once per team member: `insert into public.staff (email, role) values ('name@company.com','admin');`
6. Project Settings > API: copy **Project URL** and the **anon public key** into `js/config.js`. (Never use the service_role key in this repo.)
7. Push to GitHub (Amplify redeploys). Open `https://<your-site>/admin.html` (or the **Staff login** link in the footer) and sign in.

**Want to see it first?** Open `/admin.html?demo=1` for a preview with sample data. Nothing is saved in demo mode.

## Editing the website yourself (no developer needed)
After sign-in, `/admin.html` has three tabs:
- **Leads (CRM)**: enquiries, pipeline, notes, follow-ups, CSV export.
- **Website content**: every headline, paragraph, card, contact detail, the four homepage numbers (Trained Students, Events, Ventures, Years) and all photos/logos. Edit, press **Save changes**, and the live site updates within seconds. "Reset" returns a field to its original wording. Clearing a card's title hides that card. Upload photos as PNG/JPG/WebP up to 5 MB (hero photo: wide landscape, about 1920 px).
- **Updates & news**: publish, unpublish, edit and delete posts shown on the Updates page, with an optional photo.

The numbers currently shown on the homepage (5K+, 100+, 6, 10+) are **estimates**: replace them in *Website content > Homepage numbers*.

## What you get
- Lead capture on the homepage and Contact page (name, email/phone, interest, message, consent) with spam protection (hidden honeypot field + minimum fill time).
- Automatic source tracking: page, referrer and UTM tags (`?utm_source=instagram&utm_campaign=phonics`). Use tagged links in your social bios and ads.
- Dashboard: stats, search and filters, status pipeline (New > Contacted > Qualified > Demo booked > Won / Lost), assignee, follow-up dates with "due" highlighting, notes timeline, one-click WhatsApp/email, CSV export.
- **WhatsApp chat widget inside the site** (green button, bottom-right of every page). The visitor enters name, WhatsApp number and message in the in-page chat box; the details are saved as a lead (interest "WhatsApp chat") in the dashboard, then WhatsApp opens with the message pre-filled to your business number. Change the number in `js/config.js`.

## Security notes
- The anon key in `config.js` is public by design. Visitors can only INSERT a new lead (see the RLS policies); only users listed in `staff` can read or change anything.
- Lead data is personal data. Review `privacy.html` against UAE PDPL requirements before launch.

## About WhatsApp
A website cannot run a live two-way WhatsApp conversation by itself: replies still happen in the WhatsApp app on the AES number. To read and answer WhatsApp messages inside the CRM dashboard, you need the **WhatsApp Business Platform (Cloud API)** from Meta, which requires a verified Meta Business account, a dedicated number and a small backend (Supabase Edge Function webhook). That can be added as a next phase.

## Ideas for next steps
Email/WhatsApp notification on new lead (Supabase Edge Function + Resend/Twilio), Cloudflare Turnstile captcha, kanban view, demo-booking calendar, parent/student records, event registrations and payments, newsletter export.
