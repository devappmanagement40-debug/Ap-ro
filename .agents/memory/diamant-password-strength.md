---
name: DIAMANT password strength
description: Minimum length and strength feedback for login passwords and withdrawal PINs.
---

The user's account password and withdrawal PIN must each contain at least eight characters when created or changed. Show a three-part indicator: red for letters-only or numbers-only, yellow for mixed letters and numbers, and green when a special character is added. Existing passwords and PINs remain valid until changed.

**Why:** On 2026-11-27, the user explicitly asked for eight-character minimums and the same strength indicator on both registration fields.

**How to apply:** Enforce the minimum in both the UI and server for registration, account-password changes, and withdrawal-PIN reset/change. Keep existing credential hashes usable; do not force existing users to reset.
