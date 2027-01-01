import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/live-schedules?month=YYYY-MM&type=all|zoom|onsite
 * - ดึงตารางเรียนสดประจำเดือน (เปิดให้ทุกคนเห็นหัวข้อ, วันเวลา, สถานที่ On-site)
 * - ซ่อนลิงก์ Zoom / Meeting ID / Passcode เว้นแต่ผู้ใช้จะเป็น Admin หรือมีสิทธิ์ Premium ที่ยังไม่หมดอายุ
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const monthParam = searchParams.get("month"); // YYYY-MM
    const typeParam = searchParams.get("type") || "all";

    let pStart: string | null = null;
    let pEnd: string | null = null;

    if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
      const [y, m] = monthParam.split("-").map(Number);
      // Use Bangkok time (+07:00) for month boundaries
      const startIso = new Date(`${y}-${String(m).padStart(2, "0")}-01T00:00:00+07:00`).toISOString();
      const nextYear = m === 12 ? y + 1 : y;
      const nextMonth = m === 12 ? 1 : m + 1;
      const endIso = new Date(
        `${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00+07:00`
      ).toISOString();
      pStart = startIso;
      pEnd = endIso;
    }

    const { data: publicSchedules, error: pubErr } = await supabase.rpc(
      "get_public_live_schedules",
      {
        p_start: pStart,
        p_end: pEnd,
        p_type: typeParam,
      }
    );

    if (pubErr) throw pubErr;

    // ตรวจสอบสิทธิ์ Premium / Admin เพื่อแนบข้อมูล Zoom เฉพาะผู้มีสิทธิ์
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let canAccessZoom = false;
    const zoomMap = new Map<string, any>();

    if (user) {
      const { data: zoomRows, error: zoomErr } = await supabase.rpc("get_premium_zoom_schedules");
      if (!zoomErr && Array.isArray(zoomRows) && zoomRows.length > 0) {
        canAccessZoom = true;
        zoomRows.forEach((row: any) => zoomMap.set(row.id, row));
      } else {
        // Check role/tier explicitly so empty zoom list still reports canAccessZoom accurately
        const [{ data: profile }, { data: sub }] = await Promise.all([
          supabase.from("profiles").select("role").eq("user_id", user.id).maybeSingle(),
          supabase
            .from("user_subscriptions")
            .select("tier, status, current_period_end")
            .eq("user_id", user.id)
            .eq("status", "active")
            .gt("current_period_end", new Date().toISOString())
            .eq("tier", "premium")
            .limit(1)
            .maybeSingle(),
        ]);
        canAccessZoom = profile?.role === "admin" || Boolean(sub);
      }
    }

    const schedules = (publicSchedules || []).map((s: any) => {
      const zoomData = canAccessZoom ? zoomMap.get(s.id) : null;
      return {
        ...s,
        zoom_url: zoomData?.zoom_url || null,
        zoom_meeting_id: zoomData?.zoom_meeting_id || null,
        zoom_passcode: zoomData?.zoom_passcode || null,
      };
    });

    return NextResponse.json({
      schedules,
      canAccessZoom,
      isAuthenticated: Boolean(user),
    });
  } catch (err: any) {
    console.error("GET /api/live-schedules error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถดึงตารางเรียนสดได้" },
      { status: 500 }
    );
  }
}
