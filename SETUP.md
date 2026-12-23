# AES Empowers website: setup order

1. Upload this folder to a NEW GitHub repository (main branch).
2. In AWS Amplify, create a new app from that repository, branch main.
3. Wait for the build to show Succeeded (it runs the migration and publishes the site).
4. Authentication console: create the 3 staff users (Add user, set password).
5. Copy each staff user's ID (the long string under their email) into the SQL Editor, then run:

   insert into public.staff (user_id, email, role) values
     ('PASTE_ID_FOR_ALLABAKSH', 'allabaksh.s.win@gmail.com', 'admin'),
     ('PASTE_ID_FOR_AYESHA', 'ayesha.s@aesempowers.com', 'staff'),
     ('PASTE_ID_FOR_SUPPORT', 'support@aesempowers.com', 'staff');

6. Open /admin.html on the new site, sign in, check leads load.
7. Submit a test enquiry from the contact page; it should appear in the CRM.
8. Only then point the custom domain at this app.
