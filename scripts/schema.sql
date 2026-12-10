create table if not exists settings (
  id int primary key default 1 check (id = 1),
  class_name text not null default 'നമ്മുടെ ക്ലാസ്',
  class_code text not null,
  start_date date not null,
  place text not null default 'മലപ്പുറം',
  lat double precision not null default 11.051,
  lng double precision not null default 76.0711,
  offsets jsonb not null default '{}',
  edit_days int not null default 1 check (edit_days between 0 and 40),
  show_leaderboard boolean not null default true,
  allow_excused boolean not null default true,
  admin_hash text not null,
  admin_version int not null default 1
);
create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  roll int not null,
  name text not null check (length(name) between 1 and 60),
  pin_hash text,
  pin_version int not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists records (
  student_id uuid not null references students(id) on delete cascade,
  day date not null,
  prayer text not null check (prayer in ('fajr','dhuhr','asr','maghrib','isha')),
  status text not null check (status in ('ontime','qada','missed','excused')),
  by_admin boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (student_id, day, prayer)
);
create index if not exists records_day on records(day);
create table if not exists push_subs (
  endpoint text not null,
  student_id uuid not null references students(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  primary key (endpoint, student_id)
);
create table if not exists notif_log (
  key text primary key,
  title text not null,
  body text not null,
  sent int,
  failed int,
  created_at timestamptz not null default now()
);
create table if not exists rate_limits (
  key text primary key,
  fails int not null,
  until timestamptz not null
);
-- The app talks to Postgres only from the server. RLS with no policies plus
-- revoked grants keeps Supabase's public REST API from exposing any child's data.
alter table settings enable row level security;
alter table students enable row level security;
alter table records enable row level security;
alter table push_subs enable row level security;
alter table notif_log enable row level security;
alter table rate_limits enable row level security;
revoke all on settings, students, records, push_subs, notif_log, rate_limits from anon, authenticated;
