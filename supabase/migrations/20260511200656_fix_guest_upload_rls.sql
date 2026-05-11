-- Fix the guest photo upload RLS policy
-- The original policy's WITH CHECK subquery wasn't properly referencing the new row

DROP POLICY IF EXISTS "Guests can insert photos into open albums" ON photos;

CREATE POLICY "Guests can insert photos into open albums"
  ON photos
  FOR INSERT
  TO anon
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM albums
      WHERE albums.id = photos.album_id
      AND albums.status = 'open'
    )
  );
