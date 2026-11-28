---
name: TGOOD earnings ledger
description: Business rule for separating the deposit balance from the withdrawable earnings balance.
---

All new account activity is USDT. Deposits credit `balanceUsdt`; product earnings, referral commissions, task rewards, gift-code rewards, and other gains credit `totalEarningsUsdt`. Keep legacy `balance` and `totalEarnings` for historical XOF records only. Withdrawals use the earnings balance.

**Why:** The user requires one USDT-only experience across all countries and does not want old XOF values automatically converted. New rewards must therefore use the USDT ledger fields, not the retained legacy fields.

**How to apply:** Write new USDT rewards to `totalEarningsUsdt`, write new deposits to `balanceUsdt`, and record the currency explicitly. Refresh authenticated user state after success. Never route new rewards into legacy XOF balances.

“Solde total (USDT)” is the earnings balance (`totalEarningsUsdt`); “Solde de dépôt (USDT)” is deposits only (`balanceUsdt`). The profile and home cards must display them separately and must not add them together. Withdrawals use the total/earnings balance only.

**Why:** The user clarified that total balance is where gains are credited, while the deposit balance contains only deposits.

**How to apply:** Show `totalEarningsUsdt` as “Solde total” and `balanceUsdt` as “Solde de dépôt” on the profile and home cards. Keep withdrawal eligibility tied to `totalEarningsUsdt`; do not add an explanation about deposit withdrawals to the page unless requested.