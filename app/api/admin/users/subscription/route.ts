import { NextResponse } from "next/server";
import { verifyAdmin } from "@/utils/supabase/admin-auth";

export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  const { supabase } = auth;

  try {
    const body = await request.json();
    const {
      targetUserId,
      packageId,
      tier,
      status,
      interval,
      monthsValid,
      durationDays,
      customExpiresAt,
    } = body;

    if (!targetUserId || (!tier && !packageId)) {
      return NextResponse.json(
        { error: "ต้องระบุ targetUserId และ packageId หรือ tier" },
        { status: 400 }
      );
    }

    let finalTier: "standard" | "premium" = tier === "premium" ? "premium" : "standard";
    let finalInterval: "monthly" | "yearly" | "lifetime" =
      interval === "yearly" || interval === "lifetime" ? interval : "monthly";
    let finalPackageId: string | null = packageId || null;
    let packageName = finalTier;
    let periodEnd = new Date();

    // หากเลือกจากแพ็กเกจที่สร้างไว้ในระบบ
    if (packageId) {
      const { data: pkg, error: pkgErr } = await supabase
        .from("packages")
        .select("id, name, tier, interval, duration_type, duration_days, fixed_expires_at")
        .eq("id", packageId)
        .single();

      if (pkgErr || !pkg) {
        return NextResponse.json({ error: "ไม่พบแพ็กเกจที่เลือกในระบบ" }, { status: 404 });
      }

      finalPackageId = pkg.id;
      finalTier = pkg.tier;
      finalInterval = pkg.interval;
      packageName = pkg.name;

      if (customExpiresAt) {
        periodEnd = new Date(customExpiresAt);
      } else if (pkg.duration_type === "lifetime") {
        periodEnd = new Date("2099-12-31T23:59:59Z");
      } else if (pkg.duration_type === "fixed_date" && pkg.fixed_expires_at) {
        periodEnd = new Date(pkg.fixed_expires_at);
      } else {
        const days = Number(durationDays || pkg.duration_days || 30);
        periodEnd.setDate(periodEnd.getDate() + days);
      }
    } else {
      // กำหนดเอง (Manual)
      if (customExpiresAt) {
        periodEnd = new Date(customExpiresAt);
      } else if (
        finalInterval === "lifetime" ||
        monthsValid === "lifetime" ||
        Number(monthsValid) >= 999
      ) {
        periodEnd = new Date("2099-12-31T23:59:59Z");
      } else if (durationDays) {
        periodEnd.setDate(periodEnd.getDate() + Number(durationDays));
      } else {
        const months = parseInt(monthsValid || "1", 10);
        periodEnd.setMonth(periodEnd.getMonth() + months);
      }
    }

    // ตรวจสอบว่ามี subscription เดิมอยู่แล้วหรือไม่
    const { data: existingSub } = await supabase
      .from("user_subscriptions")
      .select("id")
      .eq("user_id", targetUserId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingSub) {
      const { error: updateErr } = await supabase
        .from("user_subscriptions")
        .update({
          package_id: finalPackageId,
          tier: finalTier,
          status: status || "active",
          interval: finalInterval,
          current_period_end: periodEnd.toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingSub.id);

      if (updateErr) throw updateErr;
    } else {
      const { error: insertErr } = await supabase
        .from("user_subscriptions")
        .insert({
          user_id: targetUserId,
          package_id: finalPackageId,
          tier: finalTier,
          status: status || "active",
          interval: finalInterval,
          current_period_end: periodEnd.toISOString(),
        });

      if (insertErr) throw insertErr;
    }

    return NextResponse.json({
      success: true,
      message: `อัปเดตสิทธิ์แพ็กเกจ "${packageName}" สำเร็จ (หมดอายุ: ${
        periodEnd.getFullYear() >= 2099
          ? "ตลอดชีพ"
          : periodEnd.toLocaleDateString("th-TH")
      })`,
    });
  } catch (err: any) {
    console.error("Admin Update Subscription Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update subscription" },
      { status: 500 }
    );
  }
}
