-- ==============================================================================
-- aifullfill.com : Dynamic Learning Packages & Entitlements Migration
-- ตารางเก็บแพ็กเกจการเรียน, ความสัมพันธ์กับคอร์ส/App/เครื่องมืออื่นๆ และระยะเวลา/วันหมดอายุ
-- ==============================================================================

-- 1. ตาราง packages
CREATE TABLE IF NOT EXISTS public.packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  badge TEXT DEFAULT '',
  description TEXT DEFAULT '',
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  period_label TEXT NOT NULL DEFAULT '/ เดือน',
  tier subscription_tier NOT NULL DEFAULT 'standard',
  interval billing_interval NOT NULL DEFAULT 'monthly',
  duration_type TEXT NOT NULL DEFAULT 'duration' CHECK (duration_type IN ('duration', 'fixed_date', 'lifetime')),
  duration_days INT DEFAULT 30,
  fixed_expires_at TIMESTAMPTZ,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  include_all_courses BOOLEAN NOT NULL DEFAULT false,
  include_all_apps BOOLEAN NOT NULL DEFAULT false,
  extra_tools JSONB NOT NULL DEFAULT '[]'::jsonb,
  max_devices INT NOT NULL DEFAULT 1,
  affiliate_commission_pct INT NOT NULL DEFAULT 10,
  is_popular BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  order_number INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_packages_active_order ON public.packages(is_active, order_number);

-- 2. ตารางเชื่อม Package <-> Courses
CREATE TABLE IF NOT EXISTS public.package_courses (
  package_id UUID NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (package_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_package_courses_course ON public.package_courses(course_id);

-- 3. ตารางเชื่อม Package <-> Apps / MCP Servers
CREATE TABLE IF NOT EXISTS public.package_apps (
  package_id UUID NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.mcp_servers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (package_id, app_id)
);

CREATE INDEX IF NOT EXISTS idx_package_apps_app ON public.package_apps(app_id);

-- 4. เปิด RLS และสร้าง Policies
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_apps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active packages are viewable by everyone" ON public.packages;
CREATE POLICY "Active packages are viewable by everyone"
  ON public.packages
  FOR SELECT
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage packages" ON public.packages;
CREATE POLICY "Admins can manage packages"
  ON public.packages
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Package courses are viewable by everyone" ON public.package_courses;
CREATE POLICY "Package courses are viewable by everyone"
  ON public.package_courses
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage package courses" ON public.package_courses;
CREATE POLICY "Admins can manage package courses"
  ON public.package_courses
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Package apps are viewable by everyone" ON public.package_apps;
CREATE POLICY "Package apps are viewable by everyone"
  ON public.package_apps
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage package apps" ON public.package_apps;
CREATE POLICY "Admins can manage package apps"
  ON public.package_apps
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. ขยายตาราง user_subscriptions และ payment_orders ให้รองรับ package_id และ plan_id แบบ Dynamic
ALTER TABLE public.user_subscriptions
  ADD COLUMN IF NOT EXISTS package_id UUID REFERENCES public.packages(id) ON DELETE SET NULL;

ALTER TABLE public.payment_orders
  DROP CONSTRAINT IF EXISTS payment_orders_plan_id_check;

ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS package_id UUID REFERENCES public.packages(id) ON DELETE SET NULL;

-- 6. อัปเดต RPC submit_payment_order ให้คำนวณวันหมดอายุจากตาราง packages (รองรับ duration_days และ fixed_expires_at)
CREATE OR REPLACE FUNCTION public.submit_payment_order(
  p_order_no TEXT,
  p_plan_id TEXT,
  p_plan_name TEXT,
  p_tier subscription_tier,
  p_interval billing_interval,
  p_original_amount NUMERIC,
  p_discount_amount NUMERIC,
  p_net_amount NUMERIC,
  p_affiliate_code TEXT,
  p_slip_url TEXT,
  p_transfer_amount NUMERIC,
  p_transfer_date TEXT,
  p_transfer_time TEXT,
  p_sender_name TEXT,
  p_bank_ref_no TEXT,
  p_slip_qr_payload TEXT,
  p_slip_file_hash TEXT,
  p_slip_verify_status TEXT,
  p_slip_verify_score INT,
  p_slip_verify_notes JSONB,
  p_is_pre_approved BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_order_id UUID;
  v_status TEXT;
  v_period_end TIMESTAMPTZ;
  v_existing_sub_id UUID;
  v_pkg RECORD;
  v_package_id UUID := NULL;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนแจ้งชำระเงิน';
  END IF;

  -- เช็คสลิปซ้ำด้วย bank_ref_no, slip_qr_payload หรือ slip_file_hash
  IF p_bank_ref_no IS NOT NULL AND TRIM(p_bank_ref_no) <> '' THEN
    IF EXISTS (
      SELECT 1 FROM public.payment_orders
      WHERE bank_ref_no = TRIM(p_bank_ref_no) AND status <> 'rejected'
    ) THEN
      RAISE EXCEPTION 'เลขที่อ้างอิงสลิปนี้เคยถูกใช้งานในระบบแล้ว กรุณาตรวจสอบอีกครั้ง';
    END IF;
  END IF;

  IF p_slip_qr_payload IS NOT NULL AND TRIM(p_slip_qr_payload) <> '' THEN
    IF EXISTS (
      SELECT 1 FROM public.payment_orders
      WHERE slip_qr_payload = TRIM(p_slip_qr_payload) AND status <> 'rejected'
    ) THEN
      RAISE EXCEPTION 'QR Code บนสลิปนี้เคยถูกใช้งานในระบบแล้ว (ป้องกันการใช้สลิปซ้ำ)';
    END IF;
  END IF;

  IF p_slip_file_hash IS NOT NULL AND TRIM(p_slip_file_hash) <> '' THEN
    IF EXISTS (
      SELECT 1 FROM public.payment_orders
      WHERE slip_file_hash = TRIM(p_slip_file_hash) AND status <> 'rejected'
    ) THEN
      RAISE EXCEPTION 'ไฟล์ภาพสลิปนี้เคยถูกอัปโหลดในระบบแล้ว กรุณาใช้สลิปใบใหม่';
    END IF;
  END IF;

  -- ค้นหาแพ็กเกจจากตาราง packages
  SELECT id, duration_type, duration_days, fixed_expires_at
  INTO v_pkg
  FROM public.packages
  WHERE slug = p_plan_id
  LIMIT 1;

  IF FOUND THEN
    v_package_id := v_pkg.id;
  END IF;

  v_status := CASE WHEN p_is_pre_approved THEN 'pre_approved' ELSE 'pending_review' END;

  INSERT INTO public.payment_orders (
    order_no, user_id, package_id, plan_id, plan_name, tier, interval,
    original_amount, discount_amount, net_amount, affiliate_code,
    slip_url, transfer_amount, transfer_date, transfer_time, sender_name,
    bank_ref_no, slip_qr_payload, slip_file_hash,
    slip_verify_status, slip_verify_score, slip_verify_notes, status
  ) VALUES (
    p_order_no, v_user_id, v_package_id, p_plan_id, p_plan_name, p_tier, p_interval,
    p_original_amount, p_discount_amount, p_net_amount, NULLIF(TRIM(p_affiliate_code), ''),
    p_slip_url, p_transfer_amount, p_transfer_date, p_transfer_time, p_sender_name,
    NULLIF(TRIM(p_bank_ref_no), ''), NULLIF(TRIM(p_slip_qr_payload), ''), NULLIF(TRIM(p_slip_file_hash), ''),
    p_slip_verify_status, p_slip_verify_score, COALESCE(p_slip_verify_notes, '[]'::jsonb), v_status
  )
  RETURNING id INTO v_order_id;

  -- หากผ่านการตรวจสลิปเบื้องต้น (Pre-Approved) ให้เปิดสิทธิ์เข้าเรียนทันที
  IF p_is_pre_approved THEN
    IF v_package_id IS NOT NULL THEN
      IF v_pkg.duration_type = 'lifetime' THEN
        v_period_end := '2099-12-31T23:59:59Z'::timestamptz;
      ELSIF v_pkg.duration_type = 'fixed_date' AND v_pkg.fixed_expires_at IS NOT NULL THEN
        v_period_end := v_pkg.fixed_expires_at;
      ELSE
        v_period_end := now() + (COALESCE(v_pkg.duration_days, 30) || ' days')::interval;
      END IF;
    ELSE
      IF p_interval = 'lifetime' THEN
        v_period_end := '2099-12-31T23:59:59Z'::timestamptz;
      ELSIF p_interval = 'yearly' THEN
        v_period_end := now() + INTERVAL '365 days';
      ELSE
        v_period_end := now() + INTERVAL '30 days';
      END IF;
    END IF;

    SELECT id INTO v_existing_sub_id
    FROM public.user_subscriptions
    WHERE user_id = v_user_id
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_existing_sub_id IS NOT NULL THEN
      UPDATE public.user_subscriptions
      SET tier = p_tier,
          status = 'active',
          interval = p_interval,
          package_id = v_package_id,
          stripe_subscription_id = 'PRE_APPROVED:' || p_order_no,
          current_period_end = v_period_end,
          updated_at = now()
      WHERE id = v_existing_sub_id;
    ELSE
      INSERT INTO public.user_subscriptions (
        user_id, package_id, tier, status, interval, stripe_subscription_id, current_period_end
      ) VALUES (
        v_user_id, v_package_id, p_tier, 'active', p_interval, 'PRE_APPROVED:' || p_order_no, v_period_end
      );
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_order_id,
    'order_no', p_order_no,
    'status', v_status
  );
END;
$$;

-- 7. อัปเดต RPC admin_review_payment_order ให้รองรับระยะเวลาจากตาราง packages
CREATE OR REPLACE FUNCTION public.admin_review_payment_order(
  p_order_id UUID,
  p_action TEXT,
  p_admin_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_pkg RECORD;
  v_period_end TIMESTAMPTZ;
  v_existing_sub_id UUID;
  v_aff RECORD;
  v_comm_amount NUMERIC(12,2);
  v_comm_rate NUMERIC(5,4);
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถอนุมัติสลิปได้';
  END IF;

  IF p_action NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'คำสั่งไม่ถูกต้อง (ต้องเป็น approved หรือ rejected)';
  END IF;

  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบรายการแจ้งโอนนี้ในระบบ';
  END IF;

  UPDATE public.payment_orders
  SET status = p_action,
      admin_note = COALESCE(p_admin_note, admin_note),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_order_id;

  IF p_action = 'approved' THEN
    -- หาแพ็กเกจเพื่อกำหนดวันหมดอายุที่แม่นยำ
    SELECT id, duration_type, duration_days, fixed_expires_at, affiliate_commission_pct
    INTO v_pkg
    FROM public.packages
    WHERE id = v_order.package_id OR slug = v_order.plan_id
    LIMIT 1;

    IF FOUND THEN
      IF v_pkg.duration_type = 'lifetime' THEN
        v_period_end := '2099-12-31T23:59:59Z'::timestamptz;
      ELSIF v_pkg.duration_type = 'fixed_date' AND v_pkg.fixed_expires_at IS NOT NULL THEN
        v_period_end := v_pkg.fixed_expires_at;
      ELSE
        v_period_end := now() + (COALESCE(v_pkg.duration_days, 30) || ' days')::interval;
      END IF;
    ELSE
      IF v_order.interval = 'lifetime' THEN
        v_period_end := '2099-12-31T23:59:59Z'::timestamptz;
      ELSIF v_order.interval = 'yearly' THEN
        v_period_end := now() + INTERVAL '365 days';
      ELSE
        v_period_end := now() + INTERVAL '30 days';
      END IF;
    END IF;

    SELECT id INTO v_existing_sub_id
    FROM public.user_subscriptions
    WHERE user_id = v_order.user_id
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_existing_sub_id IS NOT NULL THEN
      UPDATE public.user_subscriptions
      SET tier = v_order.tier,
          status = 'active',
          interval = v_order.interval,
          package_id = COALESCE(v_order.package_id, package_id),
          stripe_subscription_id = 'APPROVED:' || v_order.order_no,
          current_period_end = v_period_end,
          updated_at = now()
      WHERE id = v_existing_sub_id;
    ELSE
      INSERT INTO public.user_subscriptions (
        user_id, package_id, tier, status, interval, stripe_subscription_id, current_period_end
      ) VALUES (
        v_order.user_id, v_order.package_id, v_order.tier, 'active', v_order.interval, 'APPROVED:' || v_order.order_no, v_period_end
      );
    END IF;

    -- คำนวณค่าคอมมิชชั่น Affiliate (ถ้ามี)
    IF v_order.affiliate_code IS NOT NULL AND TRIM(v_order.affiliate_code) <> '' THEN
      SELECT id, user_id, commission_rate INTO v_aff
      FROM public.affiliates
      WHERE UPPER(affiliate_code) = UPPER(TRIM(v_order.affiliate_code))
        AND is_active = true
      LIMIT 1;

      IF FOUND AND v_aff.user_id <> v_order.user_id THEN
        IF NOT EXISTS (
          SELECT 1 FROM public.affiliate_commissions
          WHERE order_ref = v_order.order_no
        ) THEN
          v_comm_rate := COALESCE(v_aff.commission_rate, 0.10);
          v_comm_amount := ROUND(v_order.net_amount * v_comm_rate, 2);

          INSERT INTO public.affiliate_commissions (
            affiliate_id, referred_user_id, order_ref, amount, status
          ) VALUES (
            v_aff.id, v_order.user_id, v_order.order_no, v_comm_amount, 'pending'
          );
        END IF;
      END IF;
    END IF;
  ELSIF p_action = 'rejected' THEN
    UPDATE public.user_subscriptions
    SET status = 'canceled',
        updated_at = now()
    WHERE user_id = v_order.user_id
      AND stripe_subscription_id = 'PRE_APPROVED:' || v_order.order_no;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'action', p_action
  );
END;
$$;

-- 8. Seed แพ็กเกจเริ่มต้น 3 แพ็กเกจ
INSERT INTO public.packages (
  slug, name, badge, description, price, period_label, tier, interval,
  duration_type, duration_days, features, include_all_courses, include_all_apps,
  extra_tools, max_devices, affiliate_commission_pct, is_popular, is_active, order_number
)
VALUES
  (
    'monthly',
    'Standard Monthly',
    'เริ่มต้นสบายกระเป๋า',
    'เหมาะสำหรับผู้ที่ต้องการปูพื้นฐาน AI, ComfyUI, E-Book และ Local LLM',
    599,
    '/ เดือน',
    'standard',
    'monthly',
    'duration',
    30,
    '["เข้าเรียนคอร์สกลุ่ม Standard ไม่จำกัด", "ดาวน์โหลดไฟล์แนบและ Prompt ประจำบท", "ใช้งาน AI Tools & Gems พื้นฐาน", "สิทธิ์ใช้งาน MCP Server (1 เครื่อง)", "รับส่วนแบ่ง Affiliate 10%"]'::jsonb,
    false,
    false,
    '["mcp_server", "ai_gems_basic", "prompt_library"]'::jsonb,
    1,
    10,
    false,
    true,
    1
  ),
  (
    'yearly',
    'Premium Yearly',
    '★ ยอดนิยม คุ้มที่สุด',
    'เข้าถึงทุกคอร์สเรียน ซอร์สโค้ดโปรเจกต์ทั้งหมด และเครื่องมือ AI ระดับสูง',
    3890,
    '/ ปี',
    'premium',
    'yearly',
    'duration',
    365,
    '["เข้าเรียนได้ทุกคอร์ส (Standard + Premium)", "ดาวน์โหลดซอร์สโค้ดโปรเจกต์ทั้งหมด", "สิทธิ์ใช้งาน MCP Server & API Key (2 เครื่อง)", "รับส่วนแบ่ง Affiliate 15%"]'::jsonb,
    true,
    true,
    '["mcp_server", "source_code_all", "ai_gems_pro", "priority_support"]'::jsonb,
    2,
    15,
    true,
    true,
    2
  ),
  (
    'lifetime',
    'Lifetime VIP',
    'จ่ายครั้งเดียวจบ (ตลอดชีพ)',
    'ปลดล็อกทุกคอร์ส ซอร์สโค้ด และเครื่องมือ AI ในอนาคตตลอดชีพ',
    6990,
    'ครั้งเดียว',
    'premium',
    'lifetime',
    'lifetime',
    NULL,
    '["ปลดล็อกทุกคอร์สและซอร์สโค้ดตลอดชีพ", "สิทธิ์ใช้งาน MCP Server สูงสุด 3 เครื่อง", "รับอัปเดตคอร์สและเครื่องมือใหม่ในอนาคตฟรี", "รับส่วนแบ่ง Affiliate สูงสุด 25% ตลอดชีพ"]'::jsonb,
    true,
    true,
    '["mcp_server", "source_code_all", "ai_gems_pro", "future_tools", "vip_community"]'::jsonb,
    3,
    25,
    false,
    true,
    3
  )
ON CONFLICT (slug) DO NOTHING;
