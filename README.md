# Kos

**Food is how we remember.** A private, food-centred social network for families,
friends and chosen families to share recipes, cooking experiences and food memories.

## Where things stand

| Stage | What | Status |
|---|---|---|
| 1. Foundation | Database, privacy rules, sign-up/log-in, design system, app frame, home feed (read-only) | ✅ Done |
| 2. Core | Family invitations UI, creating recipes (photo / typed / both), cookbooks, recipe pages | ✅ Done |
| 3. Social | Likes, comments & replies, "I made this", saving, notifications, settings, recipe editing | ✅ Done |
| Later | Private messaging, saved-recipe collections | Phase 2 |

## How privacy works

Privacy is enforced **inside the database** (Postgres row-level security), not by
hiding things on screen. Even someone calling the API directly, or holding a link,
gets nothing they aren't allowed to see.

- Two people are "family" only after one invites and the other accepts.
- Connections are **not transitive**: if Celine ↔ Emily and Emily ↔ Stembi, Celine
  and Stembi still can't see each other's recipes.
- A recipe — and its photos, comments, likes and "I made this" updates — is visible
  only to its author and the author's direct family.
- Saved recipes, notifications and invitations are visible only to their owners.
- Removing someone revokes access both ways immediately.
- Photos live in private storage and are served through `/media/...`, which checks
  permission on every request.

The rules live in [`supabase/migrations/`](supabase/migrations/) and are proven by
[`tests/privacy.test.mjs`](tests/privacy.test.mjs), which signs up Aunty Celine, Emily
and Stembi and tries to break them (17 scenarios).

## Technology

- **App:** [Next.js 16](https://nextjs.org) (React, TypeScript, Tailwind CSS), mobile-first
- **Backend:** [Supabase](https://supabase.com) — Postgres database, logins, photo storage
- **Fonts:** Fraunces (display) and Instrument Sans (text), self-hosted

## Running it on a computer (for developers)

Needs Node.js 22+ and Docker.

```bash
npm install
npx supabase start          # local database, logins and storage
cp .env.example .env.local  # then add SUPABASE_SERVICE_ROLE_KEY from `npx supabase status`
npm run seed:sample         # optional: the sample family
npm run dev                 # http://localhost:3000
```

Sample logins (password `kosfamily`): `celine@kos.example`, `emily@kos.example`,
`stembi@kos.example`.

Other commands:

```bash
npm run test:privacy        # privacy tests (needs `npx supabase start`)
npm run build               # production build
```

If Docker can't reach Supabase's default image registry, run Supabase commands
with `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.

## Project map

```
src/app/(auth)/        welcome, sign up, log in
src/app/(app)/         the signed-in app: home, family, create, cookbook, profile…
src/app/media/         permission-checked photo delivery
src/components/        design system: buttons, fields, avatars, icons, feed posts
src/lib/               Supabase client, feed queries, formatting
supabase/migrations/   database schema and privacy rules
supabase/sample-assets handwritten cards for the sample data
scripts/               sample data + card generator
tests/                 privacy tests
```
