---
name: Mobile startup reliability
description: Preserve fast, visible startup for members opening the site on mobile connections.
---

Keep public authentication startup independent of downloading private member/admin screens and loading externally hosted fonts. Provide visible startup feedback before application modules finish downloading.

**Why:** The user repeatedly reported an entirely dark preview on a mobile connection. Large initial dependency downloads and render-blocking external resources make startup especially fragile.

**How to apply:** Preserve deferred loading of private screens, non-blocking fonts, and early loading/retry feedback when adding pages or changing the application entry.
