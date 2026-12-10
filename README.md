# നിസ്കാരം 40 — 40 Days Salah Challenge

A Malayalam PWA for madrasa classes: students mark their five daily prayers for 40 days, each teacher follows their own class from a dashboard. Runs entirely on free plans (Vercel Hobby, Supabase Free).

**Students** open the class link, tap their name and set a 4-digit PIN. They mark each prayer as on time, qada, missed or excused, see 40 tasbih beads fill up, and earn points, streaks and medals. Several children can share one phone.

**A teacher** (`/admin`) signs in with a username and password and sees only their own class. They see who has and hasn't reported, correct marks, add names, reset PINs, send notifications, share WhatsApp reports, export CSV and print certificates.

**The super admin** has a class too, and under ക്ലാസുകൾ (`/admin/classes`) watches every class, opens any of them, adds classes and teachers, and resets teachers' passwords.

**Notifications** go out at each prayer time, 25 minutes before it ends (only to those who haven't marked it), and at 9:15 PM for unfinished reports. Times use the Karachi method (18°/18°) with Shafi Asr; district and per-prayer minute corrections are in Settings.

## How it fits together

- Next.js App Router on Vercel (Mumbai). All data access is server-side; the Supabase REST API is closed off with RLS and revoked grants.
- `src/lib/challenge.ts` and `src/lib/times.ts` hold the rules (points, streaks, when a prayer can be marked, which notifications are due) with tests beside them.
- Supabase `pg_cron` calls `/api/cron/tick` every minute. Each notification is claimed once in `notif_log`, so repeats are harmless.
- Each class has its own code, start date, district and settings (`classes`). Ids sent by the browser are never trusted: every admin action goes through `allowedClass` or `classOfStudent` in `src/lib/auth.ts`.
- No student names, codes or passwords belong in this repository.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in
npm run db:setup -- --start 2026-12-11 --url https://your-app.vercel.app
npm run dev
npm test
```

The first `db:setup` prints the class code and the super admin's username and password once. On a database from the one-class version it turns that class into class 1 and keeps the password, with the username `admin`. Run it again with `--url` to point the notification cron somewhere else.
