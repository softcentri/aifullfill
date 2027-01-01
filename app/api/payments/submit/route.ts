import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

interface PlanConfig {
  id: "monthly" | "yearly" | "lifetime";
  name: string;
  tier: "standard" | "premium";
  interval: "monthly" | "yearly" | "lifetime";
  price: number;
}

const PLANS: Record<string, PlanConfig> = {
  monthly: {
    id: "monthly",
    name: "Standard Monthly",
    tier: "standard",
    interval: "monthly",
    price: 599,
  },
  yearly: {
    id: "yearly",
    name: "Premium Yearly",
    tier: "premium",
    interval: "yearly",
    price: 3890,
  },
  lifetime: {
    id: "lifetime",
    name: "Lifetime VIP",
    tier: "premium",
    interval: "lifetime",
    price: 6990,
  },
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนแจ้งชำระเงิน" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      planId,
      affiliateCode,
      promoCode,
      hasCouponDiscount,
      slipUrl,
      transferAmount,
      transferDate,
      transferTime,
      senderName,
      bankRefNo,
      slipQrPayload,
      slipFileHash,
      imageWidth,
      imageHeight,
    } = body;

    let plan = PLANS[planId];

    // ดึงข้อมูลแพ็กเกจจากตาราง packages ใน Supabase (รองรับแพ็กเกจที่ Admin สร้างเอง)
    const { data: dbPkg } = await supabase
      .from("packages")
      .select("slug, name, tier, interval, price, is_active")
      .eq("slug", String(planId || "").trim())
      .eq("is_active", true)
      .maybeSingle();

    if (dbPkg) {
      plan = {
        id: dbPkg.slug,
        name: dbPkg.name,
        tier: dbPkg.tier,
        interval: dbPkg.interval,
        price: Number(dbPkg.price),
      };
    }

    if (!plan) {
      return NextResponse.json(
        { error: "แพ็กเกจที่เลือกไม่ถูกต้อง หรือถูกปิดใช้งานแล้ว" },
        { status: 400 }
      );
    }

    // 1. คำนวณราคาสุทธิและตรวจสอบโค้ดโปรโมชั่น / คูปองพาร์ทเนอร์ (Server-side validation)
    let validAffiliateCode: string | null = null;
    let validPromoCode: string | null = null;
    let discountAmount = 0;

    // ตรวจสอบรหัส Affiliate Referral (สำหรับบันทึกค่าคอมมิชชั่นให้พาร์ทเนอร์)
    if (affiliateCode && String(affiliateCode).trim() !== "") {
      const { data: affCheck } = await supabase.rpc("validate_discount_code", {
        p_code: String(affiliateCode).trim(),
        p_plan_slug: plan.id,
        p_order_amount: plan.price,
      });

      if (affCheck && affCheck.valid && affCheck.source === "affiliate") {
        validAffiliateCode = affCheck.affiliate_code;
        if (hasCouponDiscount && !promoCode) {
          discountAmount = Number(affCheck.discount_amount) || 0;
        }
      }
    }

    // ตรวจสอบโค้ดโปรโมชั่น (Promotions table)
    if (promoCode && String(promoCode).trim() !== "") {
      const { data: promoCheck } = await supabase.rpc("validate_discount_code", {
        p_code: String(promoCode).trim(),
        p_plan_slug: plan.id,
        p_order_amount: plan.price,
      });

      if (promoCheck && promoCheck.valid && promoCheck.source === "promotion") {
        validPromoCode = promoCheck.code;
        discountAmount = Number(promoCheck.discount_amount) || 0;
      }
    }

    const netAmount = Math.max(0, plan.price - discountAmount);
    const isFreeOrder = netAmount === 0 && Boolean(validPromoCode);

    // =========================================================================
    // 1.5 กรณีใช้โค้ดส่วนลด 100% (ยอดสุทธิ = ฿0) รับสิทธิ์ฟรีทันที ไม่ต้องแนบสลิป
    // =========================================================================
    if (isFreeOrder) {
      const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const randPart = Math.random().toString(36).substring(2, 6).toUpperCase();
      const orderNo = `FREE-${datePart}-${randPart}`;
      const freeNotes = [
        {
          pass: true,
          label: `ใช้โค้ดส่วนลด 100% (${validPromoCode}) รับสิทธิ์ฟรีไม่ต้องแนบสลิป`,
        },
      ];

      const { error: freeRpcError } = await supabase.rpc("submit_payment_order", {
        p_order_no: orderNo,
        p_plan_id: plan.id,
        p_plan_name: plan.name,
        p_tier: plan.tier,
        p_interval: plan.interval,
        p_original_amount: plan.price,
        p_discount_amount: discountAmount,
        p_net_amount: 0,
        p_affiliate_code: validAffiliateCode,
        p_slip_url: `FREE_PROMO:${validPromoCode}`,
        p_transfer_amount: 0,
        p_transfer_date: new Date().toISOString().slice(0, 10),
        p_transfer_time: new Date().toTimeString().slice(0, 5),
        p_sender_name: String(senderName || user.email || "Free Coupon").trim(),
        p_bank_ref_no: `FREE-${validPromoCode}-${randPart}`,
        p_slip_qr_payload: "",
        p_slip_file_hash: "",
        p_slip_verify_status: "verified_qr",
        p_slip_verify_score: 100,
        p_slip_verify_notes: freeNotes,
        p_is_pre_approved: true,
      });

      if (freeRpcError) {
        return NextResponse.json(
          { error: freeRpcError.message || "ไม่สามารถเปิดสิทธิ์ฟรีได้" },
          { status: 400 }
        );
      }

      await supabase.rpc("apply_promotion_to_order", {
        p_order_no: orderNo,
        p_promo_code: validPromoCode,
      });

      let freeStatus: "approved" | "pre_approved" = "pre_approved";
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
      if (serviceRoleKey && supabaseUrl) {
        try {
          const supabaseAdmin = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          });
          const { data: approveData, error: approveErr } = await supabaseAdmin.rpc(
            "auto_approve_verified_order",
            {
              p_order_no: orderNo,
              p_admin_note: `Auto-approved free 100% promo (${validPromoCode})`,
            }
          );
          if (!approveErr && approveData?.success) {
            freeStatus = "approved";
          }
        } catch (autoErr) {
          console.error("Free order auto-approve error:", autoErr);
        }
      }

      return NextResponse.json({
        success: true,
        orderNo,
        status: freeStatus,
        isPreApproved: true,
        isFreeOrder: true,
        verifyScore: 100,
        verifyNotes: freeNotes,
      });
    }

    if (!slipUrl) {
      return NextResponse.json(
        { error: "กรุณาอัปโหลดภาพสลิปโอนเงิน" },
        { status: 400 }
      );
    }

    const numericTransfer = parseFloat(String(transferAmount || 0));

    // =========================================================================
    // 2. ระบบตรวจสลิปอัตโนมัติ (SlipOK Bank Verification + Preliminary Fallback)
    // =========================================================================
    let score = 0;
    const verifyNotes: { pass: boolean; label: string }[] = [];
    let verifyStatus: "verified_qr" | "pre_checked" | "warning" | "manual_review" = "manual_review";
    let finalBankRef = String(bankRefNo || "").trim();
    const cleanQr = String(slipQrPayload || "").trim();
    let slipokChecked = false;
    let slipokPassed = false;
    let slipokHardFailed = false;

    const slipokUrl = process.env.SLIPOK_API_URL?.trim();
    const slipokKey = process.env.SLIPOK_API_KEY?.trim();

    if (slipokUrl && slipokKey && (cleanQr.length >= 15 || /^https?:\/\//i.test(String(slipUrl)))) {
      try {
        const slipokBody: Record<string, any> = {
          log: true,
          amount: netAmount,
        };
        if (cleanQr.length >= 15) {
          slipokBody.data = cleanQr;
        } else {
          slipokBody.url = String(slipUrl).trim();
        }

        const slipRes = await fetch(slipokUrl, {
          method: "POST",
          headers: {
            "x-authorization": slipokKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(slipokBody),
          cache: "no-store",
        });

        const slipJson: any = await slipRes.json().catch(() => null);
        slipokChecked = true;

        if (slipRes.ok && slipJson?.success && slipJson?.data?.success !== false) {
          const d = slipJson.data || {};
          slipokPassed = true;
          score = 100;
          verifyStatus = "verified_qr";

          if (d.transRef) {
            finalBankRef = String(d.transRef).trim();
          }

          verifyNotes.push({
            pass: true,
            label: `SlipOK ยืนยันจากธนาคารสำเร็จ (ref: ${finalBankRef || "-"})`,
          });
          verifyNotes.push({
            pass: true,
            label: `ยอดโอนจริงตรงกับแพ็กเกจ (฿${Number(d.amount ?? netAmount).toLocaleString()})`,
          });
          if (d.sender?.displayName || d.receiver?.displayName) {
            verifyNotes.push({
              pass: true,
              label: `ผู้โอน: ${d.sender?.displayName || "-"} → ผู้รับ: ${d.receiver?.displayName || "-"}`,
            });
          }
        } else {
          const errCode = Number(slipJson?.code || 0);
          const errMsg = slipJson?.message || "ไม่สามารถยืนยันสลิปผ่าน SlipOK ได้";

          if (errCode === 1012) {
            return NextResponse.json(
              { error: `สลิปนี้ถูกใช้งานไปแล้ว (${errMsg})` },
              { status: 400 }
            );
          }

          if (errCode === 1013) {
            slipokHardFailed = true;
            verifyStatus = "warning";
            score = 30;
            verifyNotes.push({
              pass: false,
              label: `SlipOK: ยอดเงินบนสลิปไม่ตรงกับยอดแพ็กเกจ ฿${netAmount.toLocaleString()} (${errMsg})`,
            });
          } else if (errCode === 1014) {
            slipokHardFailed = true;
            verifyStatus = "warning";
            score = 10;
            verifyNotes.push({
              pass: false,
              label: `SlipOK: บัญชีผู้รับไม่ตรงกับบัญชีที่ผูกไว้ (${errMsg})`,
            });
          } else if (errCode === 1007 || errCode === 1008 || errCode === 1011) {
            slipokHardFailed = true;
            verifyStatus = "warning";
            score = 20;
            verifyNotes.push({
              pass: false,
              label: `SlipOK: ไม่พบ QR ชำระเงินหรือ QR หมดอายุ (${errMsg})`,
            });
          } else {
            // 1009 / 1010 / quota / bank maintenance -> fallback to manual admin review
            verifyStatus = "manual_review";
            score = 40;
            verifyNotes.push({
              pass: false,
              label: `SlipOK รอตรวจสอบเพิ่มเติม (Code ${errCode || "-"}): ${errMsg}`,
            });
          }
        }
      } catch (slipErr: any) {
        console.error("SlipOK verify error:", slipErr);
        verifyStatus = "manual_review";
        verifyNotes.push({
          pass: false,
          label: "เชื่อมต่อ SlipOK ไม่สำเร็จชั่วคราว (ส่งต่อให้แอดมินตรวจสอบ)",
        });
      }
    }

    // Fallback: กรณียังไม่ได้ตั้งค่า SlipOK Env หรือไม่สามารถเชื่อมต่อได้ ให้ตรวจเบื้องต้นตาม Rule เดิม
    if (!slipokChecked) {
      // Check 1: ยอดเงินที่โอนตรงกับยอดสุทธิของแพ็กเกจ (40 คะแนน)
      const amountDiff = Math.abs(numericTransfer - netAmount);
      if (amountDiff === 0) {
        score += 40;
        verifyNotes.push({
          pass: true,
          label: `ยอดโอนตรงกับแพ็กเกจ (฿${numericTransfer.toLocaleString()})`,
        });
      } else if (numericTransfer === plan.price && discountAmount > 0) {
        score += 40;
        verifyNotes.push({
          pass: true,
          label: `ยอดโอนตรงราคาปกติ (฿${numericTransfer.toLocaleString()})`,
        });
      } else {
        verifyNotes.push({
          pass: false,
          label: `ยอดเงินที่ระบุ (฿${numericTransfer.toLocaleString()}) ไม่ตรงกับยอดแพ็กเกจ (฿${netAmount.toLocaleString()})`,
        });
      }

      // Check 2: ตรวจ QR Payload บนสลิปธนาคาร หรือรหัสอ้างอิงสลิป (35 คะแนน)
      if (cleanQr.length >= 15) {
        score += 35;
        verifyStatus = "verified_qr";
        if (!finalBankRef) {
          finalBankRef = `QR-${cleanQr.slice(-12).toUpperCase()}`;
        }
        verifyNotes.push({
          pass: true,
          label: "ตรวจพบข้อมูล QR Code มาตรฐานสลิปธนาคารไทย",
        });
      } else if (finalBankRef.length >= 6) {
        score += 25;
        verifyStatus = "pre_checked";
        verifyNotes.push({
          pass: true,
          label: `ระบุเลขที่อ้างอิงสลิปครบถ้วน (${finalBankRef})`,
        });
      } else {
        verifyNotes.push({
          pass: false,
          label: "ไม่พบ QR บนสลิปหรือเลขที่อ้างอิงสั้นเกินไป (รอแอดมินตรวจภาพสลิป)",
        });
      }

      // Check 3: ตรวจสอบความสมบูรณ์ของไฟล์ภาพสลิปและสัดส่วนภาพ (15 คะแนน)
      const w = Number(imageWidth || 0);
      const h = Number(imageHeight || 0);
      if (w >= 250 && h >= 300) {
        score += 15;
        verifyNotes.push({
          pass: true,
          label: `ขนาดและสัดส่วนภาพสลิปสมบูรณ์ (${w}x${h} px)`,
        });
      } else {
        score += 5;
        verifyNotes.push({
          pass: false,
          label: "ความละเอียดภาพสลิปค่อนข้างต่ำ",
        });
      }

      // Check 4: ข้อมูลเวลาโอนและชื่อผู้โอนครบถ้วน (10 คะแนน)
      if (senderName && String(senderName).trim().length >= 2 && transferDate && transferTime) {
        score += 10;
        verifyNotes.push({
          pass: true,
          label: `ระบุชื่อผู้โอน (${String(senderName).trim()}) และวัน-เวลาโอนครบถ้วน`,
        });
      } else {
        verifyNotes.push({
          pass: false,
          label: "ข้อมูลชื่อผู้โอนหรือเวลาโอนไม่ครบถ้วน",
        });
      }
    }

    // ตัดสินผล Pre-Approval:
    // - หาก SlipOK ตรวจผ่าน => pre_approved ทันที (ให้แอดมินกดยืนยันอีกที)
    // - หาก SlipOK ตรวจไม่ผ่านหรือรอตรวจ => pending_review (ยังไม่เปิดสิทธิ์)
    // - หากไม่ได้เปิดใช้ SlipOK => ใช้เกณฑ์คะแนนเดิม >= 75 และยอดเงินตรง
    const amountDiff = Math.abs(numericTransfer - netAmount);
    const isAmountMatched = amountDiff === 0 || numericTransfer === plan.price;
    const isPreApproved = slipokChecked
      ? slipokPassed && !slipokHardFailed
      : score >= 75 && isAmountMatched;

    if (!slipokChecked && !isPreApproved && verifyStatus !== "verified_qr") {
      verifyStatus = score >= 50 ? "pre_checked" : "warning";
    }

    // สร้างหมายเลขคำสั่งซื้อ (Order No)
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderNo = `ORD-${datePart}-${randPart}`;

    // 3. บันทึกลงฐานข้อมูลผ่าน RPC (ตรวจสลิปซ้ำ + เปิดสิทธิ์ Pre-Approve ทันทีถ้าผ่านเกณฑ์)
    const { data: rpcResult, error: rpcError } = await supabase.rpc("submit_payment_order", {
      p_order_no: orderNo,
      p_plan_id: plan.id,
      p_plan_name: plan.name,
      p_tier: plan.tier,
      p_interval: plan.interval,
      p_original_amount: plan.price,
      p_discount_amount: discountAmount,
      p_net_amount: netAmount,
      p_affiliate_code: validAffiliateCode,
      p_slip_url: slipUrl,
      p_transfer_amount: numericTransfer,
      p_transfer_date: transferDate || new Date().toISOString().slice(0, 10),
      p_transfer_time: transferTime || new Date().toTimeString().slice(0, 5),
      p_sender_name: String(senderName || "").trim(),
      p_bank_ref_no: finalBankRef,
      p_slip_qr_payload: cleanQr,
      p_slip_file_hash: String(slipFileHash || "").trim(),
      p_slip_verify_status: verifyStatus,
      p_slip_verify_score: score,
      p_slip_verify_notes: verifyNotes,
      p_is_pre_approved: isPreApproved,
    });

    if (rpcError) {
      return NextResponse.json(
        { error: rpcError.message || "ไม่สามารถบันทึกข้อมูลการแจ้งโอนได้" },
        { status: 400 }
      );
    }

    // บันทึกโค้ดโปรโมชั่น เพิ่มจำนวนครั้งการใช้งาน และตั้งวันหมดอายุสิทธิ์เรียน (ถ้าโค้ดกำหนดไว้)
    if (validPromoCode) {
      await supabase.rpc("apply_promotion_to_order", {
        p_order_no: orderNo,
        p_promo_code: validPromoCode,
      });
    }

    // Auto-Approve เต็มรูปแบบเมื่อ SlipOK ยืนยันผ่านจากธนาคาร + มี SUPABASE_SERVICE_ROLE_KEY
    let finalOrderStatus: "approved" | "pre_approved" | "pending_review" = isPreApproved
      ? "pre_approved"
      : "pending_review";
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();

    if (slipokPassed && !slipokHardFailed && serviceRoleKey && supabaseUrl) {
      try {
        const supabaseAdmin = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: approveData, error: approveErr } = await supabaseAdmin.rpc(
          "auto_approve_verified_order",
          {
            p_order_no: orderNo,
            p_admin_note: `Auto-approved via SlipOK (ref: ${finalBankRef || "-"})`,
          }
        );
        if (!approveErr && approveData?.success) {
          finalOrderStatus = "approved";
        } else if (approveErr) {
          console.error("auto_approve_verified_order error:", approveErr);
        }
      } catch (autoErr) {
        console.error("SlipOK auto-approve exception:", autoErr);
      }
    }

    return NextResponse.json({
      success: true,
      orderNo,
      status: finalOrderStatus,
      isPreApproved,
      verifyScore: score,
      verifyNotes,
      order: rpcResult,
    });
  } catch (error: any) {
    console.error("Payment submit error:", error);
    return NextResponse.json(
      { error: error.message || "เกิดข้อผิดพลาดในการแจ้งชำระเงิน" },
      { status: 500 }
    );
  }
}
