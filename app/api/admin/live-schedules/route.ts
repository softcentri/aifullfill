import { NextResponse } from "next/server";
import { verifyAdmin } from "@/utils/supabase/admin-auth";

export const dynamic = "force-dynamic";

function parseDateTimeIso(raw: any): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const hasTz = /[zZ]|[+-]\d{2}:\d{2}$/.test(s);
  const d = new Date(hasTz ? s : `${s}+07:00`);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

// GET: ดึงตารางเรียนสด & ประกาศ Zoom ทั้งหมด (Admin)
export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const { data, error } = await auth.supabase
      .from("live_schedules")
      .select("*")
      .order("starts_at", { ascending: true });

    if (error) throw error;
    return NextResponse.json({ schedules: data || [] });
  } catch (err: any) {
    console.error("GET /api/admin/live-schedules error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถดึงข้อมูลตารางเรียนได้" },
      { status: 500 }
    );
  }
}

// POST: เพิ่มประกาศ Zoom หรือรอบเรียนสด On-site ใหม่ (Admin)
export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const startsAt = parseDateTimeIso(body.starts_at);

    if (!title || !startsAt) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อคลาส/หัวข้อ และวัน-เวลาเริ่มเรียน" },
        { status: 400 }
      );
    }

    const sessionType = body.session_type === "onsite" ? "onsite" : "zoom";

    const payload = {
      title,
      description: String(body.description || "").trim(),
      session_type: sessionType,
      required_tier: body.required_tier === "standard" ? "standard" : "premium",
      instructor: String(body.instructor || "อาจารย์อั๋น (AIEbookAcademy)").trim(),
      starts_at: startsAt,
      ends_at: parseDateTimeIso(body.ends_at),
      location: String(body.location || (sessionType === "zoom" ? "Zoom Online" : "")).trim(),
      zoom_url: body.zoom_url ? String(body.zoom_url).trim() : null,
      zoom_meeting_id: body.zoom_meeting_id ? String(body.zoom_meeting_id).trim() : null,
      zoom_passcode: body.zoom_passcode ? String(body.zoom_passcode).trim() : null,
      max_seats:
        body.max_seats !== "" && body.max_seats !== null && body.max_seats !== undefined
          ? Math.max(1, Math.floor(Number(body.max_seats)))
          : null,
      is_published: body.is_published !== undefined ? Boolean(body.is_published) : true,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await auth.supabase
      .from("live_schedules")
      .insert(payload)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({
      success: true,
      message: `เพิ่ม "${data.title}" เรียบร้อยแล้ว`,
      schedule: data,
    });
  } catch (err: any) {
    console.error("POST /api/admin/live-schedules error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถเพิ่มตารางเรียนได้" },
      { status: 500 }
    );
  }
}

// PATCH: แก้ไขประกาศ Zoom / ตารางเรียนสด (Admin)
export async function PATCH(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: "ต้องระบุ id" }, { status: 400 });
    }

    const clean: any = { updated_at: new Date().toISOString() };
    if (updates.title !== undefined) clean.title = String(updates.title || "").trim();
    if (updates.description !== undefined) clean.description = String(updates.description || "").trim();
    if (updates.session_type !== undefined)
      clean.session_type = updates.session_type === "onsite" ? "onsite" : "zoom";
    if (updates.required_tier !== undefined)
      clean.required_tier = updates.required_tier === "standard" ? "standard" : "premium";
    if (updates.instructor !== undefined) clean.instructor = String(updates.instructor || "").trim();
    if (updates.starts_at !== undefined) clean.starts_at = parseDateTimeIso(updates.starts_at);
    if (updates.ends_at !== undefined) clean.ends_at = parseDateTimeIso(updates.ends_at);
    if (updates.location !== undefined) clean.location = String(updates.location || "").trim();
    if (updates.zoom_url !== undefined)
      clean.zoom_url = updates.zoom_url ? String(updates.zoom_url).trim() : null;
    if (updates.zoom_meeting_id !== undefined)
      clean.zoom_meeting_id = updates.zoom_meeting_id
        ? String(updates.zoom_meeting_id).trim()
        : null;
    if (updates.zoom_passcode !== undefined)
      clean.zoom_passcode = updates.zoom_passcode ? String(updates.zoom_passcode).trim() : null;
    if (updates.max_seats !== undefined) {
      clean.max_seats =
        updates.max_seats === "" || updates.max_seats === null
          ? null
          : Math.max(1, Math.floor(Number(updates.max_seats)));
    }
    if (updates.is_published !== undefined) clean.is_published = Boolean(updates.is_published);

    const { data, error } = await auth.supabase
      .from("live_schedules")
      .update(clean)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({
      success: true,
      message: `อัปเดต "${data.title}" เรียบร้อยแล้ว`,
      schedule: data,
    });
  } catch (err: any) {
    console.error("PATCH /api/admin/live-schedules error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถอัปเดตตารางเรียนได้" },
      { status: 500 }
    );
  }
}

// DELETE: ลบตารางเรียนสด / ประกาศ Zoom (Admin)
export async function DELETE(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ต้องระบุ id" }, { status: 400 });
    }

    const { error } = await auth.supabase.from("live_schedules").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: "ลบรายการเรียบร้อยแล้ว",
    });
  } catch (err: any) {
    console.error("DELETE /api/admin/live-schedules error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถลบรายการได้" },
      { status: 500 }
    );
  }
}
