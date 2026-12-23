#!/usr/bin/env bash
# Downloads the original site images into assets/images (skips files that already exist, so your own replacements are kept).
# Run from the repo root:  bash download-assets.sh      (AWS Amplify runs this automatically on every build)
B="https://aesempowers.com/wp-content/uploads"; D="assets/images"; mkdir -p "$D"
get(){ [ -s "$D/$1" ] && { echo "have $1"; return; }; curl -fsSL --max-time 30 "$B/$2" -o "$D/$1" && echo "ok   $1" || { rm -f "$D/$1"; echo "skip $1 (site will use the live image instead)"; }; }
get logo.png            2024/05/logo2-01-a.png
get service-edtech.png  2024/05/1-1.png
get service-it.png      2024/05/2-2.png
get service-events.png  2024/05/3-1.png
get about-community.jpg 2024/08/KOLORO_1708329601507-1024x1024.jpg
get venture-1.png       2024/09/AES-Inspiring-Global-Teachers.png
get venture-2.png       2024/09/AES-Entepreneur.png
get venture-3.png       2024/09/WHH-AES.png
get venture-4.png       2024/09/chai-shai.png
get venture-5.png       2024/09/02.png
get venture-6.png       2024/09/05.png
exit 0
