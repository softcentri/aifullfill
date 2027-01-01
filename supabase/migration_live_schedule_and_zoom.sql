-- ==============================================================================
-- Migration: Zoom Announcements (Premium+) & Monthly On-site Live Schedule
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.live_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  session_type TEXT NOT NULL DEFAULT 'zoom' CHECK (session_type IN ('zoom', 'onsite')),
  required_tier TEXT NOT NULL DEFAULT 'premium' CHECK (required_tier IN ('standard', 'premium')),
  instructor TEXT DEFAULT 'อาจารย์อั๋น (AIEbookAcademy)',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  location TEXT DEFAULT '',
  zoom_url TEXT,
  zoom_meeting_id TEXT,
  zoom_passcode TEXT,
  max_seats INT,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_live_schedules_starts_at ON public.live_schedules(starts_at);
CREATE INDEX IF NOT EXISTS idx_live_schedules_type_pub ON public.live_schedules(session_type, is_published);

-- เปิด RLS และล็อกความปลอดภัย:
-- ให้ผู้ใช้ทั่วไปอ่านเฉพาะผ่าน Server API (ซึ่งกรอง zoom_url / passcode ออกถ้าไม่ใช่ Premium)
ALTER TABLE public.live_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage all live schedules" ON public.live_schedules;
CREATE POLICY "Admins can manage all live schedules"
  ON public.live_schedules
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- RPC ปลอดภัยสำหรับดึงตารางเรียนสดสาธารณะ (ไม่คืนค่า zoom_url / meeting_id / passcode)
CREATE OR REPLACE FUNCTION public.get_public_live_schedules(
  p_start TIMESTAMPTZ DEFAULT NULL,
  p_end TIMESTAMPTZ DEFAULT NULL,
  p_type TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  description TEXT,
  session_type TEXT,
  required_tier TEXT,
  instructor TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  location TEXT,
  max_seats INT,
  is_published BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    s.id, s.title, s.description, s.session_type, s.required_tier,
    s.instructor, s.starts_at, s.ends_at, s.location, s.max_seats, s.is_published
  FROM public.live_schedules s
  WHERE s.is_published = true
    AND (p_start IS NULL OR s.starts_at >= p_start)
    AND (p_end IS NULL OR s.starts_at < p_end)
    AND (p_type IS NULL OR p_type = 'all' OR s.session_type = p_type)
  ORDER BY s.starts_at ASC;
$$;

-- RPC สำหรับสมาชิก Premium+ / Admin ดึงข้อมูล Zoom ครบ (ตรวจสิทธิ์ภายใน DB)
CREATE OR REPLACE FUNCTION public.get_premium_zoom_schedules()
RETURNS TABLE (
  id UUID,
  title TEXT,
  description TEXT,
  session_type TEXT,
  required_tier TEXT,
  instructor TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  location TEXT,
  zoom_url TEXT,
  zoom_meeting_id TEXT,
  zoom_passcode TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_allowed BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  SELECT (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.user_subscriptions sub
      WHERE sub.user_id = v_uid
        AND sub.status = 'active'
        AND sub.current_period_end > now()
        AND sub.tier = 'premium'
    )
  ) INTO v_allowed;

  IF NOT v_allowed THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    s.id, s.title, s.description, s.session_type, s.required_tier,
    s.instructor, s.starts_at, s.ends_at, s.location,
    s.zoom_url, s.zoom_meeting_id, s.zoom_passcode
  FROM public.live_schedules s
  WHERE s.is_published = true
    AND s.session_type = 'zoom'
  ORDER BY s.starts_at ASC;
END;
$$;
