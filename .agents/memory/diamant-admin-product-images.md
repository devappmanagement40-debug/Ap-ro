---
name: DIAMANT admin-managed product images
description: Keep catalog product images editable in the administration panel and out of hardcoded source mappings.
---

Catalog images belong to each product record and remain editable in the admin panel; do not map visuals to product IDs or categories in client code. The admin panel must not expose card-color controls. Preserve any existing card colors in storage and keep rendering them for current products; new products use the original appearance. Homepage “Popular Products” must use the same product card as the catalog, including its stored color, image, details, and overall layout.

**Why:** The user asked to remove color configuration from the admin panel without requesting removal of colors already saved on products or changing their customer-facing appearance.

**How to apply:** Reuse the shared catalog card component on the homepage and catalog, routing the homepage card action to the catalog. Keep image upload, replacement, and deletion controls; omit color controls and omit `cardColor` from product update requests so saved values survive. Keep neutral placeholders when image/color values are unset and ensure uploaded image URLs remain publicly served after production builds.
