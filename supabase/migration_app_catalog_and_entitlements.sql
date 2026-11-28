-- ==============================================================================
-- 🛡️ Migration: App Catalog & Per-User App Entitlements (moviestudio-portable)
-- ขยายตาราง mcp_servers สำหรับระบบเพิ่ม App และฟังก์ชันตรวจสิทธิ์ API Key + Device Lock
-- ==============================================================================

-- 1. ขยายตาราง mcp_servers ให้รองรับระบบ App Catalog เต็มรูปแบบ
ALTER TABLE public.mcp_servers
  ADD COLUMN IF NOT EXISTS app_type TEXT NOT NULL DEFAULT 'desktop' CHECK (app_type IN ('desktop', 'web', 'mcp')),
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'AI Video Studio',
  ADD COLUMN IF NOT EXISTS download_url TEXT,
  ADD COLUMN IF NOT EXISTS download_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS os TEXT DEFAULT 'Windows / Mac',
  ADD COLUMN IF NOT EXISTS file_size TEXT DEFAULT '-',
  ADD COLUMN IF NOT EXISTS badge TEXT DEFAULT 'APP',
  ADD COLUMN IF NOT EXISTS order_number INT NOT NULL DEFAULT 0;

-- 2. RLS Policies สำหรับตาราง mcp_servers
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mcp_servers' AND policyname = 'Apps are viewable by everyone'
  ) THEN
    CREATE POLICY "Apps are viewable by everyone" ON public.mcp_servers FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mcp_servers' AND policyname = 'Admins can manage all apps'
  ) THEN
    CREATE POLICY "Admins can manage all apps" ON public.mcp_servers FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
  END IF;
END $$;

-- 3. เพิ่มข้อมูล App เริ่มต้น: MovieStudio Portable และ MovieStudio Cloud
INSERT INTO public.mcp_servers (
  slug, name, description, app_type, category, download_url,
  required_tier, is_active, min_version, os, file_size, badge, order_number
)
VALUES
  (
    'moviestudio-portable',
    'MovieStudio Portable (AI Short-Film Studio)',
    'สตูดิโอสร้างหนังสั้น AI แบบ Portable รันบนเครื่องของคุณ (เขียนบท, แตก Shot, เจนภาพ/วิดีโอ, รวมไฟล์) ยืนยันสิทธิ์ด้วย API Key จากหน้า Dashboard พร้อมระบบล็อกเครื่องและ Offline Cache 12 ชม.',
    'desktop',
    'AI Video Studio',
    '#',
    'standard',
    true,
    'v1.0.0',
    'Windows (Portable .zip)',
    'Portable ZIP',
    'PORTABLE',
    1
  ),
  (
    'moviestudio-cloud',
    'MovieStudio Cloud (AI Short-Film Studio)',
    'สตูดิโอสร้างหนังสั้น AI ครบวงจรบนคลาวด์ (เขียนบท, แตก Shot, เจนภาพ/วิดีโอผ่าน Colab ของคุณ + Local Client รวมไฟล์) เข้าใช้งานผ่าน SSO อัตโนมัติ',
    'web',
    'AI Video Studio',
    '/api/tools/moviestudio-sso',
    'standard',
    true,
    'v1.0.0',
    'Web Browser (Cloud SSO)',
    'Cloud App',
    'APP',
    2
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  app_type = EXCLUDED.app_type,
  category = EXCLUDED.category,
  order_number = EXCLUDED.order_number;
