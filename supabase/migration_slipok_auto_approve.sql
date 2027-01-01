-- ==============================================================================
-- Migration: Secure SlipOK Auto-Approve RPC (service_role only)
-- อนุญาตให้เรียกใช้ได้เฉพาะฝั่ง Server ที่ถือ Secret Key / service_role เท่านั้น
-- ป้องกันผู้ใช้ทั่วไปเรียกอนุมัติออเดอร์เองจากฝั่ง Browser
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.auto_approve_verified_order(
  p_order_no TEXT,
  p_admin_note TEXT DEFAULT 'Auto-approved via SlipOK bank verification'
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
  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE order_no = p_order_no
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Order not found');
  END IF;

  IF v_order.status = 'approved' THEN
    RETURN jsonb_build_object('success', true, 'already_approved', true, 'order_no', p_order_no);
  END IF;

  UPDATE public.payment_orders
  SET status = 'approved',
      admin_note = COALESCE(p_admin_note, admin_note),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = v_order.id;

  -- คำนวณวันหมดอายุจากแพ็กเกจ
  SELECT id, duration_type, duration_days, fixed_expires_at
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

  -- หากมีโค้ดโปรโมชั่นที่กำหนดวันหมดอายุสิทธิ์เรียนตายตัว ให้ยึดค่านั้นแทน
  IF v_order.promo_code IS NOT NULL AND TRIM(v_order.promo_code) <> '' THEN
    SELECT access_expires_at INTO v_promo
    FROM public.promotions
    WHERE UPPER(code) = UPPER(TRIM(v_order.promo_code))
    LIMIT 1;

    IF FOUND AND v_promo.access_expires_at IS NOT NULL THEN
      v_period_end := v_promo.access_expires_at;
    END IF;
  END IF;

  -- 1) เปิดหรือต่ออายุสิทธิ์การเรียนเป็น APPROVED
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

  -- 2) คำนวณและบันทึกค่าคอมมิชชั่นให้ Affiliate อัตโนมัติ (คิดจากยอดเงินจริง net_amount)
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

  RETURN jsonb_build_object(
    'success', true,
    'order_no', p_order_no,
    'status', 'approved',
    'current_period_end', v_period_end
  );
END;
$$;

-- ล็อกสิทธิ์: ให้เรียกได้เฉพาะ service_role (Server-side Secret Key) เท่านั้น
REVOKE EXECUTE ON FUNCTION public.auto_approve_verified_order(TEXT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.auto_approve_verified_order(TEXT, TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION public.auto_approve_verified_order(TEXT, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.auto_approve_verified_order(TEXT, TEXT) TO service_role;
