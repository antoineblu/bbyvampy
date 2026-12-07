# bbyvampy

Static cutecore profile page for bbyvampy.online (Cloudflare Pages, no build step).

Run locally: `python3 -m http.server 8080` then open http://localhost:8080.

## Cache busting

Local JS/CSS URLs carry `?v=N` (index.html and the imports in js/). Bump N everywhere after changing any JS or CSS, so browsers and Cloudflare never serve a stale mix:

```bash
sed -i "" -E "s/\?v=[0-9]+/?v=NEW/g" index.html js/*.js
```
