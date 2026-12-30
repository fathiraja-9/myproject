# Our Little Universe ♡

A romantic, responsive private memory space for two partners. Built with React, Vite, Framer Motion and Supabase.

## Included in this starter
- Responsive home, letters, moments, journey and surprises pages
- Animated page transitions and floating decorative elements
- Email/password signup and login via Supabase Auth
- Supabase schema with two-person relationship membership and RLS policies
- Invite code RPCs: `create_relationship` and `join_relationship`
- Demo preview when Supabase credentials are not configured

## Run locally
1. Install Node.js 20+.
2. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Run `npm install` then `npm run dev`.
4. In Supabase SQL Editor, run `supabase/schema.sql`.

## Important setup notes
- Enable Email provider in Supabase Auth.
- For production, configure the Auth site URL and redirect URLs.
- Never put a Supabase `service_role` key in this app. Only use the anon/publishable key.
- Run the SQL once in a new Supabase project. The SQL is an initial schema, not a migration designed to be re-run over existing policies.
- This starter includes auth and content CRUD wiring, but relationship onboarding UI, photo file upload, scheduled unlock enforcement, and actual piano audio playback still need to be connected before production. The current UI can preview content locally without Supabase; preview data is not persisted.

## Relationship setup
After creating accounts, use the Supabase SQL RPCs:
- `create_relationship({ p_name: 'Our Little Universe', p_anniversary: '2024-11-21' })` for the first member.
- Share the returned `invite_code` privately with the partner.
- `join_relationship({ p_invite_code: 'THE_CODE' })` for the second member.
The database rejects a third member and limits each account to one relationship.
