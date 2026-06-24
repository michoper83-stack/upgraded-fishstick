# ING Direct Banking — PRD

## Original problem statement
"ING direct banking app that does real live payment"

## Decisions (clarified with user)
- Realistic ING-branded **demo** banking app (no real bank rails — confirmed).
- Currency: **AUD** (Australian dollars).
- "Real live payment" interpreted as simulated SEPA/NPP-style payments that move balance in MongoDB.
- Auth: JWT (httpOnly cookie + Bearer fallback).
- Pay-by-PayID with **mandatory 24-hour hold** (balance untouched until release; user can cancel anytime).

## Implemented (24 Jun 2026)
- JWT auth (register/login/logout/me) with bcrypt and httpOnly cookies + Bearer fallback.
- Accounts: 3 demo accounts seeded (Orange Everyday, Orange Savings, Credit Line) in AUD.
- Transactions: 15 sample transactions seeded; search + category filter.
- Standard transfer (IBAN/BSB) — instant balance change.
- **PayID with 24h hold**: lookup, send (creates `pending_hold`), pending list, cancel, lazy auto-release on next /transactions read.
- Bill payments endpoint.
- Cards: 2 demo cards (debit Mastercard + credit Visa); freeze/unfreeze; reveal/hide number.
- Analytics: spending by category (donut + breakdown), monthly cash flow (bar chart).
- Profile update + logout.
- Mobile-responsive UI with sidebar + bottom-nav; ING orange (#FF6200) branding.

## Backlog (P1/P2)
- P1: Push notifications when PayID hold is about to release / cancelled.
- P1: Recurring/scheduled payments beyond the 24h hold window.
- P1: Real PayID directory (currently any well-formed email is treated as external PayID).
- P2: Statements PDF export, joint accounts, savings goals, multi-currency FX.
- P2: Biometric / TOTP-based PIN (currently any 4 digits unlocks).

## Next action items for the user
- Decide if they want push notifications when holds auto-release.
- Provide real recipient PayID list, or keep current demo behaviour.
