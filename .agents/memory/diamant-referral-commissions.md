---
name: DIAMANT referral commissions
description: Required default rates and admin-editable referral commission behavior.
---

DIAMANT referral commissions default to 12% for level 1, 3% for level 2, 2% for level 3, and 2% for level 4. The admin panel must remain the source of truth so all four rates can be changed without code edits. Pay commission on every paid product purchase made by a referred user, not only their first.

**Why:** The user confirmed a 2% default for level 4 and requires all rates to remain editable in the admin panel. Commissions apply to every paid purchase.

**How to apply:** Read the stored settings for commission calculations and user-facing rate displays. Apply the stored rates on each paid purchase, while excluding free products and admin-assigned products. Add missing defaults without overwriting administrator-customized rates or recalculating historical commissions.