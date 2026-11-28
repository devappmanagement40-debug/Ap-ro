---
name: Retired wheel and check-in
description: Project scope for the permanently removed wheel and daily check-in features.
---

The wheel and daily check-in features are retired and must not be reintroduced. Their pages, routes, API endpoints, settings, database state, and feature-specific assets have been removed.

Preserve user balances and all transaction rows if later changes touch adjacent account or ledger code. Historic game rewards remain financial ledger records when present; they are not game state.

**Why:** the user explicitly asked to remove the wheel and check-in completely, including their game history, from the project and shared Supabase database.

**How to apply:** keep game state out of the schema and seed process; do not add spin rewards to paid purchase or referral flows. Do not delete or rewrite balances or transaction history as a side effect.
