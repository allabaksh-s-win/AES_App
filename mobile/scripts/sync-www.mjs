// Copies the AES PUBLIC site from the repo root into mobile/www so Capacitor
// bundles it into the app. The admin is NOT bundled: Super Admin/Admin log in
// on the web admin and publish changes there. Bundled pages fetch published
// content live from the backend on every load (js/cms.js: site_content +
// published posts, cache-first then fresh), and scripts/app-refresh.js
// re-fetches on app resume, so web-published changes appear in the app
// without an app update. Lead forms also call the live backend (js/config.js).
// Images that Amplify downloads at build time (download-assets.sh) are
// fetched here into www only, never into the repo.
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mobileDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const repoRoot = path.dirname(mobileDir);
const www = path.join(mobileDir, 'www');

const PAGES = [
  'index.html', 'about.html', 'education.html', 'services.html',
  'aes-ventures.html', 'csr.html', 'updates.html', 'podcast.html',
  'contact.html', 'privacy.html', 'classsy.html',
  // admin.html deliberately excluded: publishing happens on the web admin.
];
const ADMIN_URL = 'https://aesempowers-website.amplify.app/admin.html';
// css/js copied selectively so admin-only files stay out of the public app.
const FILES = [
  'css/style.css',
  'js/backend-shim.js', 'js/config.js', 'js/cms.js', 'js/cms-fields.js',
  'js/leads.js', 'js/main.js',
];

// Same originals download-assets.sh pulls for the Amplify build.
const REMOTE_IMAGES = {
  'logo.png': '2024/05/logo2-01-a.png',
  'service-edtech.png': '2024/05/1-1.png',
  'service-it.png': '2024/05/2-2.png',
  'service-events.png': '2024/05/3-1.png',
  'about-community.jpg': '2024/08/KOLORO_1708329601507-1024x1024.jpg',
  'venture-1.png': '2024/09/AES-Inspiring-Global-Teachers.png',
  'venture-2.png': '2024/09/AES-Entepreneur.png',
  'venture-3.png': '2024/09/WHH-AES.png',
  'venture-4.png': '2024/09/chai-shai.png',
  'venture-5.png': '2024/09/02.png',
  'venture-6.png': '2024/09/05.png',
};
const UPLOADS = 'https://aesempowers.com/wp-content/uploads';

await rm(www, { recursive: true, force: true });
await mkdir(www, { recursive: true });

for (const page of PAGES) {
  const src = path.join(repoRoot, page);
  if (!existsSync(src)) throw new Error(`Missing page: ${page}`);
  let html = await readFile(src, 'utf8');
  // Staff Login -> live web admin in the system browser (app copy only).
  html = html.replaceAll(
    'class="staff-login-footer" href="admin.html"',
    `class="staff-login-footer" href="${ADMIN_URL}" target="_blank" rel="noopener"`);
  // App-only helper: external staff login + refresh published content on resume.
  html = html.replace('</body>', '<script src="js/app-refresh.js"></script>\n</body>');
  await writeFile(path.join(www, page), html);
}
for (const file of FILES) {
  const src = path.join(repoRoot, file);
  if (!existsSync(src)) throw new Error(`Missing file: ${file}`);
  await mkdir(path.dirname(path.join(www, file)), { recursive: true });
  await cp(src, path.join(www, file));
}
await cp(path.join(repoRoot, 'assets'), path.join(www, 'assets'), { recursive: true });
await cp(path.join(mobileDir, 'scripts', 'app-refresh.js'), path.join(www, 'js', 'app-refresh.js'));

// Expose cms.js load() as AES_CMS.refresh() in the app copy so app-refresh.js
// can re-fetch published content on resume (website file unchanged).
const cmsPath = path.join(www, 'js', 'cms.js');
let cms = await readFile(cmsPath, 'utf8');
if (!cms.includes('window.AES_CMS = { values: vals, get: k => vals[k] };')) {
  throw new Error('cms.js shape changed: AES_CMS export not found, update sync-www.mjs');
}
cms = cms.replace(
  'window.AES_CMS = { values: vals, get: k => vals[k] };',
  'window.AES_CMS = { values: vals, get: k => vals[k], refresh: () => load() };');
await writeFile(cmsPath, cms);

// Fetch any referenced image the repo does not carry (js/main.js falls back
// to the live site at runtime, but bundled is faster and works offline).
const imgDir = path.join(www, 'assets', 'images');
await mkdir(imgDir, { recursive: true });
for (const [name, remote] of Object.entries(REMOTE_IMAGES)) {
  const dest = path.join(imgDir, name);
  if (existsSync(dest) && (await stat(dest)).size > 0) continue;
  try {
    const res = await fetch(`${UPLOADS}/${remote}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeFile(dest, Buffer.from(await res.arrayBuffer()));
    console.log(`downloaded assets/images/${name}`);
  } catch (err) {
    console.warn(`WARN could not download ${name}: ${err.message} (runtime fallback will load it live)`);
  }
}

let files = 0, bytes = 0;
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p);
    else { files++; bytes += (await stat(p)).size; }
  }
}
await walk(www);
console.log(`www ready: ${files} files, ${(bytes / 1024 / 1024).toFixed(2)} MB (${PAGES.length} public pages, admin NOT bundled)`);
