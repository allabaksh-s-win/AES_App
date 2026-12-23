# Deploy to GitHub + AWS Amplify Hosting

## 1. Put it on GitHub
1. Create a new empty repo on github.com (e.g. `aesempowers-website`).
2. Unzip the project and upload everything in the folder (drag-and-drop on the repo page works, or `git init && git add . && git commit -m "AES site" && git remote add origin <url> && git push -u origin main`).
   Make sure `amplify.yml`, `customHttp.yml` and the `assets/` folder are included.

## 2. Connect Amplify
1. AWS Console > **AWS Amplify** > **Create new app** > **GitHub** > authorise > pick the repo and `main` branch.
2. Amplify detects `amplify.yml` automatically. Save and deploy (about 2 minutes). On every build it downloads the original images from aesempowers.com and publishes only the website files (the `docs/` and `supabase/` folders are not published).
3. Every `git push` to `main` redeploys automatically.

## 3. Custom domain
Amplify > **Hosting > Custom domains** > add `aesempowers.com` and follow the DNS steps. HTTPS is automatic.
Do this only when you are ready to replace the current WordPress site.

## 4. Photos and logos
- The hero photo (`assets/images/hero.jpg`), header logo (`logo.png`) and new AES logo (`aes-logo.png`) were cut from your screenshots as temporary stand-ins. The hero photo has a blurred patch in the middle of the crowd where text was removed.
- **Easiest way to replace them:** sign in to `/admin.html` > *Website content* > *Logos & photos* and upload the originals. No code or redeploy needed (needs the Supabase setup in `CRM_SETUP.md`).
- Or replace the files in `assets/images/` with the same names and push to GitHub.

## 5. CRM
Not live until Supabase is connected, see `CRM_SETUP.md`. Before that you can preview it at `https://<your-site>/admin.html?demo=1` (sample data, nothing saved). The "Staff login" link is in the website footer.
