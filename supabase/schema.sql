-- Run this file in Supabase SQL Editor. Never expose the service_role key in frontend code.
create extension if not exists pgcrypto;
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text not null default 'Someone', created_at timestamptz not null default now());
create table public.relationships (id uuid primary key default gen_random_uuid(), name text not null default 'Our Little Universe', anniversary date not null default date '2024-11-21', invite_code text not null unique default upper(substr(encode(gen_random_bytes(8),'hex'),1,10)), created_by uuid not null references auth.users(id), created_at timestamptz not null default now());
create table public.relationship_members (relationship_id uuid not null references public.relationships(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, joined_at timestamptz not null default now(), primary key(relationship_id,user_id), unique(user_id));
create table public.letters (id uuid primary key default gen_random_uuid(), relationship_id uuid not null references public.relationships(id) on delete cascade, created_by uuid not null references auth.users(id), title text not null, body text not null, sender_name text, recipient_name text, unlock_at timestamptz, created_at timestamptz not null default now());
create table public.moments (id uuid primary key default gen_random_uuid(), relationship_id uuid not null references public.relationships(id) on delete cascade, created_by uuid not null references auth.users(id), title text not null, description text not null default '', moment_date date, image_url text, created_at timestamptz not null default now());
create table public.journey (id uuid primary key default gen_random_uuid(), relationship_id uuid not null references public.relationships(id) on delete cascade, created_by uuid not null references auth.users(id), title text not null, description text not null default '', event_date date not null default current_date, created_at timestamptz not null default now());
create table public.surprises (id uuid primary key default gen_random_uuid(), relationship_id uuid not null references public.relationships(id) on delete cascade, created_by uuid not null references auth.users(id), title text not null, message text not null, unlock_at timestamptz, created_at timestamptz not null default now());

create or replace function public.is_relationship_member(rid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.relationship_members where relationship_id=rid and user_id=auth.uid()); $$;
create or replace function public.create_relationship(p_name text default 'Our Little Universe', p_anniversary date default date '2024-11-21') returns table(relationship_id uuid, invite_code text) language plpgsql security definer set search_path=public as $$ declare rid uuid; code text; begin
 if auth.uid() is null then raise exception 'Login diperlukan'; end if;
 if exists(select 1 from public.relationship_members where user_id=auth.uid()) then raise exception 'Akun sudah terhubung ke ruang'; end if;
 insert into public.profiles(id,display_name) values(auth.uid(),coalesce(nullif(auth.jwt()->'user_metadata'->>'display_name',''),'Someone')) on conflict(id) do nothing;
 insert into public.relationships(name,anniversary,created_by) values(p_name,p_anniversary,auth.uid()) returning id, relationships.invite_code into rid,code;
 insert into public.relationship_members values(rid,auth.uid(),now()); return query select rid,code; end $$;
create or replace function public.join_relationship(p_invite_code text) returns uuid language plpgsql security definer set search_path=public as $$ declare rid uuid; n int; begin
 if auth.uid() is null then raise exception 'Login diperlukan'; end if;
 if exists(select 1 from public.relationship_members where user_id=auth.uid()) then raise exception 'Akun sudah terhubung ke ruang'; end if;
 select id into rid from public.relationships where invite_code=upper(trim(p_invite_code)) for update;
 if rid is null then raise exception 'Kode undangan tidak ditemukan'; end if;
 select count(*) into n from public.relationship_members where relationship_id=rid; if n>=2 then raise exception 'Ruang ini sudah memiliki dua anggota'; end if;
 insert into public.profiles(id,display_name) values(auth.uid(),coalesce(nullif(auth.jwt()->'user_metadata'->>'display_name',''),'Someone')) on conflict(id) do nothing;
 insert into public.relationship_members values(rid,auth.uid(),now()); return rid; end $$;

alter table public.profiles enable row level security; alter table public.relationships enable row level security; alter table public.relationship_members enable row level security; alter table public.letters enable row level security; alter table public.moments enable row level security; alter table public.journey enable row level security; alter table public.surprises enable row level security;
create policy "profile self or partner read" on public.profiles for select using (id=auth.uid() or exists(select 1 from public.relationship_members a join public.relationship_members b using(relationship_id) where a.user_id=auth.uid() and b.user_id=profiles.id));
create policy "profile self insert" on public.profiles for insert with check(id=auth.uid()); create policy "profile self update" on public.profiles for update using(id=auth.uid()) with check(id=auth.uid());
create policy "relationship members read" on public.relationships for select using(public.is_relationship_member(id)); create policy "relationship members list" on public.relationship_members for select using(public.is_relationship_member(relationship_id));
do $$ declare t text; begin foreach t in array array['letters','moments','journey','surprises'] loop
 execute format('create policy "members read %1$s" on public.%1$I for select using(public.is_relationship_member(relationship_id))',t);
 execute format('create policy "members add %1$s" on public.%1$I for insert with check(public.is_relationship_member(relationship_id) and created_by=auth.uid())',t);
 execute format('create policy "author edit %1$s" on public.%1$I for update using(public.is_relationship_member(relationship_id) and created_by=auth.uid()) with check(public.is_relationship_member(relationship_id) and created_by=auth.uid())',t);
 execute format('create policy "author delete %1$s" on public.%1$I for delete using(public.is_relationship_member(relationship_id) and created_by=auth.uid())',t);
 end loop; end $$;
grant execute on function public.create_relationship(text,date) to authenticated; grant execute on function public.join_relationship(text) to authenticated;
