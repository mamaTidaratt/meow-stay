-- PostgreSQL / Supabase. The database itself refuses double booking.
create extension if not exists btree_gist;
create table room (code text primary key, type text not null check (type in ('standard','deluxe','suite')),
  price_per_night int not null check (price_per_night > 0), max_cats int not null check (max_cats > 0));
create table owner (id bigint generated always as identity primary key, name text not null, phone text not null unique,
  consent_at timestamptz not null);
create table cat (id bigint generated always as identity primary key, owner_id bigint not null references owner,
  name text not null, fvrcp_date date not null, rabies_date date not null);
create table booking (id bigint generated always as identity primary key, code text not null unique,
  owner_id bigint not null references owner, room_code text not null references room,
  check_in date not null, check_out date not null check (check_out > check_in),
  status text not null default 'pending' check (status in ('pending','confirmed','checked_in','checked_out','cancelled','expired')),
  total int not null, deposit int not null, created_at timestamptz not null default now(),
  constraint no_double_booking exclude using gist (room_code with =, daterange(check_in, check_out, '[)') with &&)
    where (status in ('pending','confirmed','checked_in')));
create table booking_cat (booking_id bigint references booking on delete cascade, cat_id bigint references cat,
  primary key (booking_id, cat_id));
create table daily_report (booking_id bigint references booking on delete cascade, report_date date,
  food text, litter text, mood text, note text, primary key (booking_id, report_date));
-- Schedule every 15 minutes (pg_cron or an n8n workflow).
create function expire_holds() returns int language sql as $$
  with u as (update booking set status='expired' where status='pending' and created_at < now() - interval '24 hours' returning 1)
  select count(*)::int from u $$;
-- Deny by default on Supabase: no policy means the public API key can read nothing.
alter table room enable row level security; alter table owner enable row level security;
alter table cat enable row level security; alter table booking enable row level security;
alter table booking_cat enable row level security; alter table daily_report enable row level security;
insert into room select 'S'||i,'standard',350,1 from generate_series(1,6) i;
insert into room select 'D'||i,'deluxe',550,2 from generate_series(1,4) i;
insert into room select 'F'||i,'suite',950,4 from generate_series(1,2) i;
