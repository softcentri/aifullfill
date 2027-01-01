-- ==============================================================================
-- Migration: Promotion Fixed Access Window (e.g. Learn Jan 1 - Jan 31, 2027)
-- เพิ่มคอลัมน์กำหนดช่วงเวลาสิทธิ์การเรียนเฉพาะสำหรับโค้ดโปรโมชั่น
-- ==============================================================================

-- 1. เพิ่มคอลัมน์ access_starts_at และ access_expires_at ในตาราง promotions
ALTER TABLE public.promotions
  ADD COLUMN IF NOT EXISTS access_starts_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS access_expires_at TIMESTAMPTZ;

-- 2. อัปเดต RPC validate_discount_code ให้คืนค่า access_starts_at / access_expires_at ด้วย
CREATE OR REPLACE FUNCTION public.validate_discount_code(
  p_code TEXT,
  p_plan_slug TEXT DEFAULT NULL,
  p_order_amount NUMERIC DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
  v_clean TEXT := UPPER(TRIM(COALESCE(p_code, '')));
  v_promo public.promotions%ROWTYPE;
  v_aff RECORD;
  v_amount NUMERIC(12,2) := GREATEST(0, COALESCE(p_order_amount, 0));
  v_discount NUMERIC(12,2) := 0;
  v_pkg_slug TEXT := LOWER(TRIM(COALESCE(p_plan_slug, '')));
BEGIN
  IF v_clean = '' THEN
    RETURN jsonb_build_object('valid', false, 'message', 'กรุณากรอกรหัสโค้ดส่วนลด');
  END IF;

  -- 1) ตรวจสอบจากตาราง promotions ก่อน
  SELECT * INTO v_promo
  FROM public.promotions
  WHERE UPPER(code) = v_clean
  LIMIT 1;

  IF FOUND THEN
    IF NOT v_promo.is_active THEN
      RETURN jsonb_build_object('valid', false, 'message', 'โค้ดส่วนลดนี้ถูกปิดใช้งานแล้ว');
    END IF;

    IF v_promo.starts_at IS NOT NULL AND now() < v_promo.starts_at THEN
      RETURN jsonb_build_object('valid', false, 'message', 'โค้ดส่วนลดนี้ยังไม่ถึงวันเริ่มใช้งาน');
    END IF;

    IF v_promo.expires_at IS NOT NULL AND now() > v_promo.expires_at THEN
      RETURN jsonb_build_object('valid', false, 'message', 'โค้ดส่วนลดนี้หมดอายุแล้ว');
    END IF;

    IF v_promo.max_uses IS NOT NULL AND v_promo.used_count >= v_promo.max_uses THEN
      RETURN jsonb_build_object('valid', false, 'message', 'โค้ดส่วนลดนี้ถูกใช้ครบจำนวนสิทธิ์แล้ว');
    END IF;

    IF v_promo.min_order_amount > 0 AND v_amount < v_promo.min_order_amount THEN
      RETURN jsonb_build_object(
        'valid', false,
        'message', 'ยอดสั่งซื้อขั้นต่ำสำหรับโค้ดนี้คือ ฿' || TRIM(TO_CHAR(v_promo.min_order_amount, 'FM999,999,990'))
      );
    END IF;

    IF jsonb_typeof(v_promo.applicable_package_slugs) = 'array'
       AND jsonb_array_length(v_promo.applicable_package_slugs) > 0
       AND v_pkg_slug <> '' THEN
      IF NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(v_promo.applicable_package_slugs) AS s
        WHERE LOWER(TRIM(s)) = v_pkg_slug
      ) THEN
        RETURN jsonb_build_object('valid', false, 'message', 'โค้ดส่วนลดนี้ไม่สามารถใช้กับแพ็กเกจที่เลือกได้');
      END IF;
    END IF;

    IF v_promo.discount_type = 'percent' THEN
      v_discount := ROUND(v_amount * (v_promo.discount_value / 100.0), 0);
      IF v_promo.max_discount_amount IS NOT NULL AND v_promo.max_discount_amount > 0 THEN
        v_discount := LEAST(v_discount, v_promo.max_discount_amount);
      END IF;
    ELSE
      v_discount := v_promo.discount_value;
    END IF;

    v_discount := LEAST(GREATEST(0, v_discount), v_amount);

    RETURN jsonb_build_object(
      'valid', true,
      'source', 'promotion',
      'code', v_promo.code,
      'name', v_promo.name,
      'discount_type', v_promo.discount_type,
      'discount_value', v_promo.discount_value,
      'discount_amount', v_discount,
      'access_starts_at', v_promo.access_starts_at,
      'access_expires_at', v_promo.access_expires_at,
      'message', 'ใช้โค้ด "' || v_promo.code || '" (' || v_promo.name || ') สำเร็จ'
    );
  END IF;

  -- 2) หากไม่พบใน promotions ให้เช็คโค้ด Affiliate พาร์ทเนอร์ (ส่วนลดเริ่มต้น 5%)
  SELECT id, user_id, affiliate_code, custom_coupon_code
  INTO v_aff
  FROM public.affiliates
  WHERE is_active = true
    AND (UPPER(affiliate_code) = v_clean OR UPPER(custom_coupon_code) = v_clean)
  LIMIT 1;

  IF FOUND THEN
    IF auth.uid() IS NOT NULL AND v_aff.user_id = auth.uid() THEN
      RETURN jsonb_build_object('valid', false, 'message', 'ไม่สามารถใช้รหัสแนะนำของตัวเองได้');
    END IF;

    v_discount := ROUND(v_amount * 0.05, 0);

    RETURN jsonb_build_object(
      'valid', true,
      'source', 'affiliate',
      'code', COALESCE(v_aff.custom_coupon_code, v_aff.affiliate_code),
      'affiliate_code', v_aff.affiliate_code,
      'discount_type', 'percent',
      'discount_value', 5,
      'discount_amount', v_discount,
      'message', 'ใช้รหัสพาร์ทเนอร์ ' || COALESCE(v_aff.custom_coupon_code, v_aff.affiliate_code) || ' สำเร็จ (ลด 5%)'
    );
  END IF;

  RETURN jsonb_build_object('valid', false, 'message', 'ไม่พบรหัสโค้ดส่วนลดนี้ในระบบ');
END;
$$;

-- 3. RPC: บันทึกโค้ดโปรโมชั่นลงออเดอร์ + นับยอดใช้ + ตั้งวันหมดอายุสิทธิ์เรียน (กรณี Pre-Approved)
CREATE OR REPLACE FUNCTION public.apply_promotion_to_order(
  p_order_no TEXT,
  p_promo_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_order public.payment_orders%ROWTYPE;
  v_promo public.promotions%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE order_no = p_order_no AND user_id = v_uid
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'ไม่พบคำสั่งซื้อ');
  END IF;

  SELECT * INTO v_promo
  FROM public.promotions
  WHERE UPPER(code) = UPPER(TRIM(p_promo_code))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'ไม่พบโค้ดโปรโมชั่น');
  END IF;

  UPDATE public.payment_orders
  SET promo_code = v_promo.code,
      updated_at = now()
  WHERE id = v_order.id;

  UPDATE public.promotions
  SET used_count = used_count + 1,
      updated_at = now()
  WHERE id = v_promo.id;

  -- หากออเดอร์ผ่าน Pre-Approved และโค้ดมีกำหนดวันหมดอายุสิทธิ์เรียนตายตัว ให้ปรับทันที
  IF v_order.status = 'pre_approved' AND v_promo.access_expires_at IS NOT NULL THEN
    UPDATE public.user_subscriptions
    SET current_period_end = v_promo.access_expires_at,
        updated_at = now()
    WHERE user_id = v_uid
      AND stripe_subscription_id = 'PRE_APPROVED:' || p_order_no;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'promo_code', v_promo.code,
    'access_expires_at', v_promo.access_expires_at
  );
END;
$$;

-- 4. อัปเดต admin_review_payment_order ให้ยึด access_expires_at จากโค้ดโปรโมชั่น (ถ้ามี)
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
  v_promo RECORD;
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

    -- หากมีโค้ดโปรโมชั่นที่กำหนดวันหมดอายุสิทธิ์เรียนตายตัว (access_expires_at) ให้ใช้ค่านั้นแทน
    IF v_order.promo_code IS NOT NULL AND TRIM(v_order.promo_code) <> '' THEN
      SELECT access_expires_at INTO v_promo
      FROM public.promotions
      WHERE UPPER(code) = UPPER(TRIM(v_order.promo_code))
      LIMIT 1;

      IF FOUND AND v_promo.access_expires_at IS NOT NULL THEN
        v_period_end := v_promo.access_expires_at;
      END IF;
    END IF;

    -- 1) เปิดหรือต่ออายุสิทธิ์การเรียน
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
          package_id = COALESCE(v_pkg.id, v_order.package_id),
          stripe_subscription_id = 'APPROVED:' || v_order.order_no,
          current_period_end = v_period_end,
          updated_at = now()
      WHERE id = v_existing_sub_id;
    ELSE
      INSERT INTO public.user_subscriptions (
        user_id, package_id, tier, status, interval, stripe_subscription_id, current_period_end
      ) VALUES (
        v_order.user_id, COALESCE(v_pkg.id, v_order.package_id), v_order.tier, 'active', v_order.interval, 'APPROVED:' || v_order.order_no, v_period_end
      );
    END IF;

    -- 2) คำนวณและบันทึกค่าคอมมิชชั่นให้ Affiliate (ถ้ามีรหัสแนะนำ และยังไม่เคยจ่ายค่าคอมสำหรับ Order นี้)
    IF v_order.affiliate_code IS NOT NULL AND TRIM(v_order.affiliate_code) <> '' THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.affiliate_commissions WHERE order_id = v_order.order_no
      ) THEN
        SELECT * INTO v_aff
        FROM public.affiliates
        WHERE is_active = true
          AND (
            UPPER(affiliate_code) = UPPER(TRIM(v_order.affiliate_code))
            OR UPPER(custom_coupon_code) = UPPER(TRIM(v_order.affiliate_code))
          )
          AND user_id <> v_order.user_id
        LIMIT 1;

        IF FOUND THEN
          INSERT INTO public.affiliate_referrals (affiliate_id, referred_user_id, status)
          VALUES (v_aff.id, v_order.user_id, 'active')
          ON CONFLICT (referred_user_id) DO NOTHING;

          v_comm_rate := v_aff.commission_rate;
          v_comm_amount := ROUND(v_order.net_amount * v_comm_rate, 2);

          INSERT INTO public.affiliate_commissions (
            affiliate_id, referred_user_id, order_id, plan_name,
            order_amount, commission_rate, commission_amount, status
          ) VALUES (
            v_aff.id, v_order.user_id, v_order.order_no, v_order.plan_name,
            v_order.net_amount, v_comm_rate, v_comm_amount, 'approved'
          );

          UPDATE public.affiliates
          SET total_earned = total_earned + v_comm_amount,
              current_balance = current_balance + v_comm_amount,
              updated_at = now()
          WHERE id = v_aff.id;
        END IF;
      END IF;
    END IF;

  ELSIF p_action = 'rejected' THEN
    UPDATE public.user_subscriptions
    SET status = 'canceled',
        current_period_end = now(),
        updated_at = now()
    WHERE user_id = v_order.user_id
      AND (
        stripe_subscription_id = 'PRE_APPROVED:' || v_order.order_no
        OR stripe_subscription_id = 'APPROVED:' || v_order.order_no
      );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'status', p_action
  );
END;
$$;
