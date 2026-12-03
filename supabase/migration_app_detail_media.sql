-- ==============================================================================
-- Migration: App Detail Sale Page Media (Text, Images, Video)
-- เพิ่มคอลัมน์ detail_content, detail_video_url, detail_images ให้ตาราง mcp_servers
-- ==============================================================================

ALTER TABLE public.mcp_servers
  ADD COLUMN IF NOT EXISTS detail_content TEXT,
  ADD COLUMN IF NOT EXISTS detail_video_url TEXT,
  ADD COLUMN IF NOT EXISTS detail_images JSONB NOT NULL DEFAULT '[]'::jsonb;
