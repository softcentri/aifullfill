-- ==============================================================================
-- Migration: Affiliate Security Hardening & Atomic Payout RPCs
-- 1. ล็อก RLS ป้องกันผู้ใช้แก้ยอดเงิน/ค่าคอม/สถานะถอนเงินเองจากฝั่ง Browser
-- 2. เพิ่ม Atomic RPC สำหรับขอถอนเงิน, คืนเงินตอนปฏิเสธ, และอัปเดตบัญชีธนาคารอย่างปลอดภัย
-- ==============================================================================

-- 1. RPC: พาร์ทเนอร์อัปเดตข้อมูลบัญชีธนาคาร & คูปอง (แก้ได้เฉพาะ 4 คอลัมน์ที่ปลอดภัยเท่านั้น)
CREATE OR REPLACE FUNCTION public.update_my_affiliate_profile(
  p_bank_name TEXT,
  p_bank_account_number TEXT,
  p_bank_account_name TEXT,
  p_custom_coupon_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean_code TEXT;
  v_updated public.affiliates%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  v_clean_code := NULL;
  IF p_custom_coupon_code IS NOT NULL AND TRIM(p_custom_coupon_code) <> '' THEN
    v_clean_code := UPPER(REGEXP_REPLACE(TRIM(p_custom_coupon_code), '[^A-Za-z0-9]', '', 'g'));
    IF LENGTH(v_clean_code) < 3 THEN
      v_clean_code := NULL;
    END IF;
  END IF;

  UPDATE public.affiliates
  SET bank_name = NULLIF(TRIM(p_bank_name), ''),
      bank_account_number = NULLIF(TRIM(p_bank_account_number), ''),
      bank_account_name = NULLIF(TRIM(p_bank_account_name), ''),
      custom_coupon_code = COALESCE(v_clean_code, custom_coupon_code),
      updated_at = now()
  WHERE user_id = v_uid
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบบัญชีพาร์ทเนอร์ของคุณ';
  END IF;

  RETURN to_jsonb(v_updated);
END;
$$;

-- 2. RPC: ขอถอนเงินแบบ Atomic (ป้องกันกดถอนซ้ำซ้อน / Race Condition)
CREATE OR REPLACE FUNCTION public.request_affiliate_payout()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_aff public.affiliates%ROWTYPE;
  v_amount NUMERIC(12,2);
  v_payout public.affiliate_payouts%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_aff
  FROM public.affiliates
  WHERE user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบบัญชีพาร์ทเนอร์ของคุณ';
  END IF;

  IF v_aff.bank_account_number IS NULL OR v_aff.bank_name IS NULL OR v_aff.bank_account_name IS NULL THEN
    RAISE EXCEPTION 'กรุณาระบุข้อมูลบัญชีธนาคารให้ครบถ้วนก่อนขอถอนเงิน';
  END IF;

  v_amount := COALESCE(v_aff.current_balance, 0);
  IF v_amount < 500 THEN
    RAISE EXCEPTION 'ยอดเงินขั้นต่ำในการถอนคือ 500 บาท';
  END IF;

  INSERT INTO public.affiliate_payouts (
    affiliate_id, amount, bank_name, bank_account_number, bank_account_name, status
  ) VALUES (
    v_aff.id, v_amount, v_aff.bank_name, v_aff.bank_account_number, v_aff.bank_account_name, 'pending'
  )
  RETURNING * INTO v_payout;

  UPDATE public.affiliates
  SET current_balance = 0,
      updated_at = now()
  WHERE id = v_aff.id;

  RETURN jsonb_build_object(
    'payout_id', v_payout.id,
    'amount', v_amount
  );
END;
$$;

-- 3. RPC: คืนยอดเงินเมื่อ Admin ปฏิเสธคำขอถอนเงิน
CREATE OR REPLACE FUNCTION public.increment_affiliate_balance(
  aff_id UUID,
  amount_to_add NUMERIC
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Admin only';
  END IF;

  UPDATE public.affiliates
  SET current_balance = COALESCE(current_balance, 0) + COALESCE(amount_to_add, 0),
      updated_at = now()
  WHERE id = aff_id;
END;
$$;

-- 4. ล็อก RLS ของ affiliates และ affiliate_payouts ให้แน่นหนาขึ้น
DROP POLICY IF EXISTS "Users and admins can manage own affiliate" ON public.affiliates;

CREATE POLICY "Users can view own affiliate and admins can view all"
  ON public.affiliates
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

CREATE POLICY "Users can insert own affiliate with safe defaults"
  ON public.affiliates
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND total_earned = 0
    AND current_balance = 0
  );

CREATE POLICY "Admins can update and delete affiliates"
  ON public.affiliates
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete affiliates"
  ON public.affiliates
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Users and admins can manage own payouts" ON public.affiliate_payouts;

CREATE POLICY "Users can view own payouts and admins can view all"
  ON public.affiliate_payouts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.affiliates a
      WHERE a.id = affiliate_id AND a.user_id = (SELECT auth.uid())
    )
    OR public.is_admin()
  );

CREATE POLICY "Admins can manage payouts"
  ON public.affiliate_payouts
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
