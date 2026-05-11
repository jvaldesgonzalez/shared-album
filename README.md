# Shared Album

A Next.js + Supabase app for creating event photo albums. Guests upload photos via a unique link/QR code, and the admin curates them before displaying in a slideshow.

## Features

- **Admin Dashboard** — Create and manage event albums
- **Photo Missions** — Add fun photo prompts/ideas for guests
- **Guest Upload** — Anonymous photo uploads via unique link or QR code
- **Moderation** — Review, approve, reject, or delete photos
- **Presentation Mode** — Fullscreen slideshow with auto-advance and keyboard controls
- **Mobile Optimized** — Camera-friendly upload for guests

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS + shadcn/ui
- Supabase (Auth, Postgres, Storage)

## Setup

### 1. Create a Supabase project

Go to [supabase.com](https://supabase.com) and create a new project.

### 2. Configure Authentication (Recommended)

For the smoothest experience, disable email confirmation:

**Supabase Dashboard → Authentication → Providers → Email → Turn OFF "Confirm email"**

This lets users sign up and log in immediately without checking their inbox.

### 3. Run the database schema

1. Go to **Supabase Dashboard → SQL Editor → New query**
2. Copy the entire contents of `supabase/schema.sql`
3. Click **Run**

This creates:
- `albums` table (with auto-generated 8-char slug)
- `photos` table (pending/approved/rejected status)
- Row Level Security (RLS) policies
- Storage bucket `photos` with upload/read/delete policies
- Auto-slug and updated_at triggers

### 4. Add environment variables

Your `.env.local` should already have your Supabase credentials:

```bash
NEXT_PUBLIC_BASE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://omzlepudchepuwindwew.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_mQcv_auCmBGdCNUZIJ3QYQ_tkdKjabr
```

**For production**, change `NEXT_PUBLIC_BASE_URL` to your deployed domain (e.g. `https://shared-album.vercel.app`).

### 5. Run the dev server

```bash
npm install
npm run dev
```

## How to Use

### Admin

1. Go to `/login` and create an account
2. From the dashboard, click **Create Album**
3. Add title, description, and photo missions (one per line)
4. Your album gets an auto-generated slug like `xk9mP2qL`
5. Share the link `/a/xk9mP2qL` or generate a QR code
6. Click into your album to review uploads (Pending/Approved/Rejected tabs)
7. Click **Present Mode** for a fullscreen slideshow of approved photos
8. **Close Album** when the event is over (read-only, no more uploads)

### Guest

1. Open the link or scan the QR code on their phone
2. See event info and photo mission ideas
3. Tap the upload button → take a photo or pick from camera roll
4. Photo is sent for approval and appears in the gallery once approved

## Keyboard Shortcuts (Presentation Mode)

| Key | Action |
|-----|--------|
| `→` or `Space` | Next photo |
| `←` | Previous photo |
| `P` | Play/Pause auto-advance |

## Database Schema

### `albums`
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid | Primary key |
| `slug` | text | Unique 8-char shareable link (auto-generated) |
| `title` | text | Album name |
| `description` | text | Event description |
| `missions` | text[] | Array of photo prompt ideas |
| `status` | text | `open` or `closed` |
| `admin_id` | uuid | Supabase Auth user ID |

### `photos`
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid | Primary key |
| `album_id` | uuid | FK to albums |
| `storage_path` | text | Supabase Storage path |
| `status` | text | `pending`, `approved`, or `rejected` |

## Troubleshooting

**Error: "Could not find the table 'public.albums'"**
→ You haven't run `supabase/schema.sql` yet. Go to SQL Editor and run it.

**Error: "Email not confirmed" on login**
→ Either disable "Confirm email" in Auth settings, or check your inbox for the confirmation email.

## License

MIT
