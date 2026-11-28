---
name: Replit preview verification
description: Verify the Replit URL itself and prevent Vite watcher memory exhaustion.
---

When diagnosing a black or stale Replit preview, test the exact current `REPLIT_DEV_DOMAIN` URL from outside the local preview, including the page and its JavaScript entry. A local browser screenshot alone does not prove the user's link is healthy. Inspect the `Start application` logs for Node heap exhaustion; restarting only restores service temporarily if the process still reaches its memory limit. Prefer checking the current assigned dev-domain value over reusing a URL copied from an older screenshot.

**Why:** The app rendered locally while its external preview returned 502 after the Node process exhausted its 4 GB heap. The earlier unprefixed host also returned 404, so local rendering and an old link gave misleading signals.

**How to apply:** Verify the current external page and module requests return 200, check the workflow remains running, and treat an anonymous `/api/auth/me` 401 as expected only when the public login page visibly renders.

The workflow dashboard can report `running` after its server has stopped responding. A fresh request to port 5000 and the current external URL, plus a rendered screenshot, are stronger checks than workflow state alone. If an unresponsive Node process remains, stop the workflow cleanly before starting it again.

**Why:** A workflow once appeared active while port 5000 had no listener and the browser preview timed out; stopping and cleanly restarting restored the current Axiom pages.

**How to apply:** Do not keep clicking restart based only on workflow status; confirm the server responds before and after a clean restart.

For this Vite app, launch the TypeScript server with `node --import tsx` rather than the `tsx` CLI if the latter grows to multiple gigabytes and stalls the preview. The direct Node loader remained responsive during repeated local and external page checks.

**Why:** The `tsx` CLI launch reached about 3.4 GB RSS and stopped answering; the direct loader stayed near 243 MB and served the same routes.

**How to apply:** Keep the dev script on the direct Node loader unless new profiling shows a different cause.

Do not append a new random query string to `/src/main.tsx` for each development page request. Vite keeps module-graph entries by URL, so per-request variants can accumulate and grow the long-running dev server's memory. The HTML response already uses `no-store`.

**Why:** Every preview page request previously generated a unique entry-module URL; the development server later exhausted its 4 GB heap.

**How to apply:** Keep the Vite entry URL stable in development and use normal Vite HMR/cache behavior.

Restrict Vite's filesystem watcher to the actual app source roots. Relative ignore globs can miss paths after dependency symlinks resolve into system directories; use an absolute-path allowlist for the client, shared code, and imported assets.

**Why:** In this workspace, Vite followed a dependency path into `/nix/store/.../setuptools/tests`, repeatedly traversed system files, and exhausted the Node heap while port 5000 still appeared open.

**How to apply:** Watch only `client`, `shared`, and `attached_assets`; then verify the exact Replit URL, a browser render, and stable process memory after the page loads.
