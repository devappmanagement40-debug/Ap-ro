---
name: DIAMANT admin configurability
description: Business settings and their customer-facing explanations stay editable in the administration panel
---

For DIAMANT, operational business values and the live customer-facing text that explains them must come from admin-managed settings. Keep initial defaults centralized, seed or migrate them only when missing, and preserve existing admin-configured values during startup. When a setting changes, all affected calculations, previews, FAQs, popups, and instructions must reflect the stored value.

The FAQ should explain the core operational sections. Mutable thresholds, fees, commission rates, reward ranges, and product eligibility must be rendered from current settings or catalog records, while explanatory prose remains admin-editable; do not hardcode mutable amounts into the FAQ.

**Why:** On 2026-10-10, the user asked for every section to be documented and the VIP level explanations to update when its conditions change.

**How to apply:** Show live values separately from editable prose and test that changing a setting or product condition changes the corresponding FAQ entry.

The user clarified on 2026-11-27: “Je dois pouvoir tout modifier dans le panel administrateur je dis bien tout.” Treat all product settings, business rules, and customer-facing content as in scope; do not assume fixed policies or static copy are exempt without asking.

Product and staking catalog rows are database-owned. Preserve existing rows and let the admin panel create, edit, and delete them; startup code must not seed or delete catalog entries.

**Why:** On 2026-10-07, the user explicitly said to keep all current products, make them editable in the admin panel, and not hardcode catalog entries.

**How to apply:** Audit every setting from its admin control through persistence, server behavior, and all live UI surfaces. Add controls for product rules and copy that are still fixed, and remove or wire any admin controls that have no effect. Preserve historical transactions and product snapshots when a setting changes; keep defaults centralized and seed only when missing.
