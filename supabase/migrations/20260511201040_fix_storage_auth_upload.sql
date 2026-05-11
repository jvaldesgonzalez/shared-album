-- Fix: authenticated users also need upload access to the photos bucket
-- (admins testing the guest flow while logged in, or any future authenticated upload feature)

DROP POLICY IF EXISTS "Authenticated users can upload photos" ON storage.objects;

CREATE POLICY "Authenticated users can upload photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'photos');
