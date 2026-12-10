# നിസ്കാരം 40 — 40 Days Salah Challenge

A Malayalam PWA for one madrasa class: students mark their five daily prayers for 40 days, the teacher follows along from a dashboard. Runs entirely on free plans (Vercel Hobby, Supabase Free).

**Students** open the class link, tap their name and set a 4-digit PIN. They mark each prayer as on time, qada, missed or excused, see 40 tasbih beads fill up, and earn points, streaks and medals. Several children can share one phone.

**The teacher** (`/admin`) sees who has and hasn't reported, corrects marks, adds names, resets PINs, sends notifications, shares WhatsApp reports, exports CSV and prints certificates.

**Notifications** go out at each prayer time, 25 minutes before it ends (only to those who haven't marked it), and at 9:15 PM for unfinished reports. Times use the Karachi method (18°/18°) with Shafi Asr; district and per-prayer minute corrections are in Settings.

## How it fits together

- Next.js App Router on Vercel (Mumbai). All data access is server-side; the Supabase REST API is closed off with RLS and revoked grants.
- `src/lib/challenge.ts` and `src/lib/times.ts` hold the rules (points, streaks, when a prayer can be marked, which notifications are due) with tests beside them.
- Supabase `pg_cron` calls `/api/cron/tick` every minute. Each notification is claimed once in `notif_log`, so repeats are harmless.
- No student names, codes or passwords belong in this repository.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in
npm run db:setup -- --start 2026-12-11 --url https://your-app.vercel.app
npm run dev
npm test
```

The first `db:setup` prints the class code and the admin password once. Run it again with `--url` to point the notification cron somewhere else.
