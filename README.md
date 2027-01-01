# Cohome

Canonical app: `cohome-next/` — Expo / React Native (TypeScript) with Supabase backend. All new work goes there.

## Run

```bash
cd cohome-next
npx expo start
```

Scan the QR code with Expo Go, or press `w` for web. Environment variables go in `cohome-next/.env.local` (never commit it).

## Features (cohome-next)

- Household membership and invitations (share sheet + `cohome://join?code=CODE` deep link, manual code fallback)
- Tasks/chores: assignment, schedule, swaps, photo proof
- Bills: even/uneven splits, mark paid, Cash App / Venmo / Google Pay links
- House calendar, bulletin board (posts, comments, read receipts)
- Shared shopping list, inventory/ownership tracking, maintenance
- Notifications/activity, premium entitlement

## Other folders (legacy — do not build on these)

- `app/`, `App.js`, root `app.json`/`package.json`: earlier JavaScript Expo prototype, not wired to Supabase.
- `client/`, `server/`: minimal Express scaffold, superseded by Supabase.
- `cohome-next-notes/`: product specs and planning notes.

Database schema lives in Supabase; migrations so far are in `cohome-next/supabase/migrations/` (core schema export still pending).
