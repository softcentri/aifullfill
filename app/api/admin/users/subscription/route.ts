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
      targetUserIds,
      packageId,
      tier,
      status,
      interval,
      monthsValid,
      durationDays,
      customExpiresAt,
    } = body;

    const userIds: string[] = Array.isArray(targetUserIds) && targetUserIds.length > 0
      ? Array.from(new Set(targetUserIds.filter(Boolean)))
      : targetUserId
      ? [targetUserId]
      : [];

    if (userIds.length === 0 || (!tier && !packageId)) {
      return NextResponse.json(
        { error: "ต้องระบุสมาชิกที่ต้องการปรับสิทธิ์ และ packageId หรือ tier" },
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

    const nowIso = new Date().toISOString();
    const periodEndIso = periodEnd.toISOString();
    const finalStatus = status || "active";

    // ดึง subscription เดิมของสมาชิกทั้งหมดที่เลือกในครั้งเดียว
    const { data: existingSubs, error: fetchErr } = await supabase
      .from("user_subscriptions")
      .select("id, user_id")
      .in("user_id", userIds)
      .order("created_at", { ascending: false });

    if (fetchErr) throw fetchErr;

    const latestSubByUser = new Map<string, string>();
    for (const row of existingSubs || []) {
      if (!latestSubByUser.has(row.user_id)) {
        latestSubByUser.set(row.user_id, row.id);
      }
    }

    const subIdsToUpdate = Array.from(latestSubByUser.values());
    const userIdsToInsert = userIds.filter((uid) => !latestSubByUser.has(uid));

    if (subIdsToUpdate.length > 0) {
      const { error: updateErr } = await supabase
        .from("user_subscriptions")
        .update({
          package_id: finalPackageId,
          tier: finalTier,
          status: finalStatus,
          interval: finalInterval,
          current_period_end: periodEndIso,
          updated_at: nowIso,
        })
        .in("id", subIdsToUpdate);

      if (updateErr) throw updateErr;
    }

    if (userIdsToInsert.length > 0) {
      const insertRows = userIdsToInsert.map((uid) => ({
        user_id: uid,
        package_id: finalPackageId,
        tier: finalTier,
        status: finalStatus,
        interval: finalInterval,
        current_period_end: periodEndIso,
      }));
      const { error: insertErr } = await supabase
        .from("user_subscriptions")
        .insert(insertRows);

      if (insertErr) throw insertErr;
    }

    const expiryLabel =
      periodEnd.getFullYear() >= 2099
        ? "ตลอดชีพ"
        : periodEnd.toLocaleDateString("th-TH");

    return NextResponse.json({
      success: true,
      count: userIds.length,
      message:
        userIds.length > 1
          ? `อัปเดตสิทธิ์แพ็กเกจ "${packageName}" ให้สมาชิก ${userIds.length} คน สำเร็จ (หมดอายุ: ${expiryLabel})`
          : `อัปเดตสิทธิ์แพ็กเกจ "${packageName}" สำเร็จ (หมดอายุ: ${expiryLabel})`,
    });
  } catch (err: any) {
    console.error("Admin Update Subscription Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update subscription" },
      { status: 500 }
    );
  }
}
