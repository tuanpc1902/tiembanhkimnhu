# Deploying Tiệm Bánh Kim Như on a VPS

## Prerequisites
- A VPS (Ubuntu 22.04+ recommended) with Docker Engine + the Compose plugin, and `sqlite3` (`sudo apt install sqlite3`).
- DNS `A` records for `tiembanhkimnhu.com` and `www.tiembanhkimnhu.com` pointing to the VPS (do this at cut-over, not before).
- Ports 80 and 443 open.

## First deployment
1. Copy the project to the server. If this folder lives inside a larger git repository, copy it rather than cloning:
   `rsync -av --exclude node_modules --exclude .next --exclude data --exclude uploads --exclude .git ./ user@vps:/opt/kimnhu/`
2. On the server: `cd /opt/kimnhu && cp .env.example .env` and edit `.env`: set `ADMIN_EMAIL`, a long random `ADMIN_PASSWORD` (10+ characters), and `SITE_URL=https://tiembanhkimnhu.com`.
3. `mkdir -p data uploads backups import && sudo chown -R 1000:1000 data uploads import`
4. `docker compose build`
5. Create the schema, default categories/pages/settings and the admin account: `docker compose --profile tools run --rm tools`
6. `docker compose up -d`, then check `docker compose ps` (both services healthy/running) and open the site.
7. Sign in at `/admin` and review every seeded text (sample content), then confirm prices and certification claims with the owner.

## Import products from the old WordPress site
1. `docker compose --profile tools run --rm tools node_modules/.bin/tsx scripts/import-wordpress.ts fetch`
2. Edit `import/wp-products.json` (remove products you do not want, or set `"include": false`).
3. `docker compose --profile tools run --rm tools node_modules/.bin/tsx scripts/import-wordpress.ts apply`
4. Add English names/descriptions, check photos and re-categorise items in **Món & thực đơn**. Products from old categories with no match in the new tree ("Bánh lạnh - bánh Âu", "Bánh kẹo tết", "Thức uống", "Quà tặng…") land in "Bánh ngọt & bakery".

## Import pages and blog posts from the old WordPress site
The same tool converts the old **policy/service pages** (returns, privacy, shipping, payment, terms, careers, classes, cafe supply, announcements) and all **blog posts** to Markdown, downloads their photos into the new uploads, and keeps every post's original address and date, so old links keep working.
```
T="docker compose --profile tools run --rm tools node_modules/.bin/tsx scripts/import-wordpress.ts"
$T pages:fetch     # writes import/wp-pages.json; read it, fix or set "include": false
$T pages:apply      # add --overwrite to replace pages that already have content (English text is kept)
$T posts:fetch     # writes import/wp-posts.json (about 230 posts)
$T posts:apply      # slugs that already exist are skipped, so it is safe to re-run
```
The fetch commands print a warning for anything that needs a human: pages that converted to nothing, and pages linking to **PDF/Word files on the old site** (the Hồ sơ công bố page has about 25). Those links stop working once the domain moves: download the files and host them elsewhere (or keep the old `/wp-content/uploads/` folder served) before cut-over. A few blog photos may fail to download; the import reports how many and leaves those links pointing at the old site.

## Cut-over from WordPress
1. Lower the DNS TTL a day before. Keep the old site running until the new one is verified on the server's IP (`curl -H "Host: tiembanhkimnhu.com" http://<vps-ip>/` or a temporary `SITE_DOMAIN`).
2. Switch the DNS `A` records to the new VPS. Caddy obtains the HTTPS certificate automatically on first request.
3. Test the old URLs redirect (e.g. `/gioi-thieu` → `/vi/about`, `/san-pham/...` → `/vi/menu`), then submit `/sitemap.xml` in Google Search Console.
4. Blog posts: after `posts:apply`, each old post address (e.g. `/ten-bai-viet/`) redirects to `/vi/news/ten-bai-viet`. Posts that were not imported redirect to the News list.

## Backups
The owner can also download the database from **Tài khoản → Tải bản sao dữ liệu** (a copy of the data, not the photos; logged-in sessions are removed from it, but it contains the admin password hash, so keep it private).

Add to the server's crontab (`crontab -e`):
```
15 2 * * * /opt/kimnhu/scripts/backup.sh >> /opt/kimnhu/backups/backup.log 2>&1
```
Copy `backups/` off the server regularly. **Restore:** stop the app (`docker compose stop app`), copy the chosen `app-*.db` to `data/app.db`, extract `uploads-*.tar.gz` in the project folder, `docker compose start app`.

## Updating
```
rsync … (as above)
docker compose build app && docker compose up -d app
```
Database migrations run automatically on start-up.

## Troubleshooting
- **`SQLITE_CANTOPEN` / permission denied:** `sudo chown -R 1000:1000 data uploads`.
- **Login form does nothing / "Invalid Server Actions request":** the proxy must forward the original host; the provided Caddyfile does. Do not put another proxy in front without forwarding `X-Forwarded-Host`.
- **Login rate limiting depends on the client IP.** The app reads the first `X-Forwarded-For` value, which the provided Caddy sets itself (it ignores a client-supplied one). If you add another proxy or CDN in front, make it overwrite `X-Forwarded-For` too; otherwise attackers can rotate the header to bypass the limit, or (if no IP is forwarded) all visitors share one bucket and 30 failed logins would lock the owner out for 15 minutes.
- **Uploads:** each photo is limited to 10 MB and one upload request to 40 MB in total. `/admin` is excluded from the request proxy (`src/proxy.ts`), because Next truncates proxied request bodies at 10 MB.
- **Contact form:** messages land in **Tin nhắn liên hệ** in the admin (with an unread counter). The form has a hidden honeypot field and allows 5 messages per address per hour; like the login limit, that depends on the client IP described above.
- **Changed the admin email in the admin?** Then use the new address in `.env` (`ADMIN_EMAIL`) too: re-running step 5 with the old one would create a second admin account.
- **Forgot admin password:** set a new `ADMIN_PASSWORD` in `.env` and re-run step 5 (the account's password is updated).
