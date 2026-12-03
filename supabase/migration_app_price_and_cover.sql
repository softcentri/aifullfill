-- ==============================================================================
-- Migration: App Display Price & 1:1 Cover Image + Storage Bucket
-- เพิ่มคอลัมน์ price และ cover_url ให้ตาราง mcp_servers พร้อม Bucket เก็บปก App 1:1
-- ==============================================================================

-- 1. เพิ่มคอลัมน์ราคาแสดงผล (price) และลิงก์ภาพปก 1:1 (cover_url)
ALTER TABLE public.mcp_servers
  ADD COLUMN IF NOT EXISTS price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cover_url TEXT;

-- 2. สร้าง Storage Bucket สำหรับเก็บภาพปก App (app-covers)
INSERT INTO storage.buckets (id, name, public)
VALUES ('app-covers', 'app-covers', true)
ON CONFLICT (id) DO NOTHING;

-- 3. RLS Policies สำหรับ Bucket app-covers
DROP POLICY IF EXISTS "Anyone can view app covers" ON storage.objects;
CREATE POLICY "Anyone can view app covers"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'app-covers');

DROP POLICY IF EXISTS "Admins can upload app covers" ON storage.objects;
CREATE POLICY "Admins can upload app covers"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'app-covers' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update app covers" ON storage.objects;
CREATE POLICY "Admins can update app covers"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'app-covers' AND public.is_admin())
  WITH CHECK (bucket_id = 'app-covers' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete app covers" ON storage.objects;
CREATE POLICY "Admins can delete app covers"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'app-covers' AND public.is_admin());
