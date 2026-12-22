-- ==============================================================================
-- Migration: Promotions & Discount Codes System
-- รองรับโค้ดส่วนลดแบบเปอร์เซ็นต์ (%) และลดเป็นจำนวนเงิน (บาท), วันหมดอายุ, จำกัดสิทธิ์,
-- และทำงานร่วมกับรหัส Affiliate Referral ได้อย่างไร้รอยต่อ
-- ==============================================================================

-- 1. ตาราง promotions (โค้ดส่วนลด / แคมเปญโปรโมชั่น)
CREATE TABLE IF NOT EXISTS public.promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  discount_type TEXT NOT NULL DEFAULT 'percent' CHECK (discount_type IN ('percent', 'fixed')),
  discount_value NUMERIC(12,2) NOT NULL CHECK (discount_value > 0),
  max_discount_amount NUMERIC(12,2),
  min_order_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  applicable_package_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  max_uses INT,
  used_count INT NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_promotions_code ON public.promotions(code);
CREATE INDEX IF NOT EXISTS idx_promotions_active ON public.promotions(is_active, expires_at);

-- 2. เพิ่มคอลัมน์ promo_code ใน payment_orders (เก็บโค้ดโปรโมชั่นแยกจาก affiliate_code)
ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS promo_code TEXT;

-- 3. เปิด RLS บน promotions (เฉพาะ Admin จัดการได้, ผู้ใช้ทั่วไปเช็คผ่าน RPC)
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage promotions" ON public.promotions;
CREATE POLICY "Admins can manage promotions"
  ON public.promotions
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. RPC: ตรวจสอบโค้ดส่วนลด (เช็คทั้ง promotions และ affiliates)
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

-- 5. RPC: เพิ่มจำนวนครั้งการใช้งานโค้ดโปรโมชั่น (Atomic)
CREATE OR REPLACE FUNCTION public.increment_promotion_usage(p_code TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_code IS NULL OR TRIM(p_code) = '' THEN
    RETURN;
  END IF;

  UPDATE public.promotions
  SET used_count = used_count + 1,
      updated_at = now()
  WHERE UPPER(code) = UPPER(TRIM(p_code));
END;
$$;
