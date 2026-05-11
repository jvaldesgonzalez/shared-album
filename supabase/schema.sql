-- ============================================================
-- Shared Album - Database Schema
-- Run this ENTIRE file in Supabase SQL Editor
-- ============================================================

-- 1. Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create albums table
CREATE TABLE IF NOT EXISTS albums (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  missions TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Create photos table
CREATE TABLE IF NOT EXISTS photos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  album_id UUID NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Enable RLS
ALTER TABLE IF EXISTS albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS photos ENABLE ROW LEVEL SECURITY;

-- 5. Album policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Admins can manage their own albums'
  ) THEN
    CREATE POLICY "Admins can manage their own albums"
      ON albums FOR ALL TO authenticated
      USING (admin_id = auth.uid())
      WITH CHECK (admin_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Anyone can read albums'
  ) THEN
    CREATE POLICY "Anyone can read albums"
      ON albums FOR SELECT TO anon
      USING (true);
  END IF;
END $$;

-- 6. Photo policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Admins can manage photos in their albums'
  ) THEN
    CREATE POLICY "Admins can manage photos in their albums"
      ON photos FOR ALL TO authenticated
      USING (album_id IN (SELECT id FROM albums WHERE admin_id = auth.uid()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Guests can insert photos into open albums'
  ) THEN
    CREATE POLICY "Guests can insert photos into open albums"
      ON photos FOR INSERT TO anon
      WITH CHECK (album_id IN (SELECT id FROM albums WHERE status = 'open'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Guests can view approved photos'
  ) THEN
    CREATE POLICY "Guests can view approved photos"
      ON photos FOR SELECT TO anon
      USING (status = 'approved');
  END IF;
END $$;

-- 7. Create storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) DO NOTHING;

-- 8. Storage policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Anyone can upload photos' AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Anyone can upload photos"
      ON storage.objects FOR INSERT TO anon
      WITH CHECK (bucket_id = 'photos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Anyone can read photos' AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Anyone can read photos"
      ON storage.objects FOR SELECT TO anon
      USING (bucket_id = 'photos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can delete photos' AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Authenticated users can delete photos"
      ON storage.objects FOR DELETE TO authenticated
      USING (bucket_id = 'photos');
  END IF;
END $$;

-- 9. Auto-generate slug trigger
CREATE OR REPLACE FUNCTION auto_generate_album_slug()
RETURNS TRIGGER AS $$
DECLARE
  chars TEXT := 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result TEXT := '';
  i INTEGER;
  exists_check BOOLEAN;
BEGIN
  IF NEW.slug IS NOT NULL AND NEW.slug <> '' THEN
    RETURN NEW;
  END IF;

  LOOP
    result := '';
    FOR i IN 1..8 LOOP
      result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    END LOOP;
    SELECT EXISTS(SELECT 1 FROM albums WHERE slug = result) INTO exists_check;
    EXIT WHEN NOT exists_check;
  END LOOP;

  NEW.slug := result;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS albums_auto_slug ON albums;
CREATE TRIGGER albums_auto_slug
  BEFORE INSERT ON albums
  FOR EACH ROW
  EXECUTE FUNCTION auto_generate_album_slug();

-- 10. Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS albums_updated_at ON albums;
CREATE TRIGGER albums_updated_at
  BEFORE UPDATE ON albums
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();
