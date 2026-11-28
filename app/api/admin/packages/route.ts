import { NextResponse } from "next/server";
import { verifyAdmin } from "@/utils/supabase/admin-auth";

export const dynamic = "force-dynamic";

function sanitizeSlug(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

// GET: ดึงแพ็กเกจทั้งหมด + รายการคอร์สและ App ทั้งหมดสำหรับหน้า Admin
export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  const { supabase } = auth;

  try {
    const [pkgRes, coursesRes, appsRes] = await Promise.all([
      supabase
        .from("packages")
        .select(`
          *,
          package_courses ( course_id ),
          package_apps ( app_id )
        `)
        .order("order_number", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("courses")
        .select("id, title, slug, content_type, required_tier, is_published")
        .order("order_number", { ascending: true }),
      supabase
        .from("mcp_servers")
        .select("id, slug, name, app_type, category, required_tier, is_active")
        .order("order_number", { ascending: true }),
    ]);

    if (pkgRes.error) throw pkgRes.error;
    if (coursesRes.error) throw coursesRes.error;
    if (appsRes.error) throw appsRes.error;

    const packages = (pkgRes.data || []).map((pkg: any) => ({
      ...pkg,
      course_ids: (pkg.package_courses || []).map((c: any) => c.course_id),
      app_ids: (pkg.package_apps || []).map((a: any) => a.app_id),
      package_courses: undefined,
      package_apps: undefined,
    }));

    return NextResponse.json({
      packages,
      courses: coursesRes.data || [],
      apps: appsRes.data || [],
    });
  } catch (err: any) {
    console.error("GET /api/admin/packages error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถดึงข้อมูลแพ็กเกจได้" },
      { status: 500 }
    );
  }
}

// POST: สร้างแพ็กเกจใหม่พร้อมผูกคอร์ส / App / เครื่องมือเพิ่มเติม
export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  const { supabase } = auth;

  try {
    const body = await request.json();
    const {
      slug,
      name,
      badge,
      description,
      price,
      period_label,
      tier,
      interval,
      duration_type,
      duration_days,
      fixed_expires_at,
      features,
      include_all_courses,
      include_all_apps,
      extra_tools,
      max_devices,
      affiliate_commission_pct,
      is_popular,
      is_active,
      order_number,
      course_ids,
      app_ids,
    } = body;

    const cleanSlug = sanitizeSlug(slug || name);
    if (!cleanSlug || !name) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อแพ็กเกจและรหัส Slug" },
        { status: 400 }
      );
    }

    const validDurationType =
      duration_type === "fixed_date" || duration_type === "lifetime"
        ? duration_type
        : "duration";

    const validInterval =
      interval === "yearly" || interval === "lifetime" ? interval : "monthly";

    const { data: created, error: insertError } = await supabase
      .from("packages")
      .insert({
        slug: cleanSlug,
        name: String(name).trim(),
        badge: badge || "",
        description: description || "",
        price: Number(price) || 0,
        period_label: period_label || "/ เดือน",
        tier: tier === "premium" ? "premium" : "standard",
        interval: validInterval,
        duration_type: validDurationType,
        duration_days:
          validDurationType === "duration" ? Math.max(1, Number(duration_days) || 30) : null,
        fixed_expires_at:
          validDurationType === "fixed_date" && fixed_expires_at ? fixed_expires_at : null,
        features: Array.isArray(features) ? features.filter(Boolean) : [],
        include_all_courses: Boolean(include_all_courses),
        include_all_apps: Boolean(include_all_apps),
        extra_tools: Array.isArray(extra_tools) ? extra_tools.filter(Boolean) : [],
        max_devices: Math.max(1, Number(max_devices) || 1),
        affiliate_commission_pct: Math.max(0, Math.min(100, Number(affiliate_commission_pct) ?? 10)),
        is_popular: Boolean(is_popular),
        is_active: is_active !== undefined ? Boolean(is_active) : true,
        order_number: Number(order_number) || 0,
      })
      .select("*")
      .single();

    if (insertError) throw insertError;

    // ผูกคอร์สเรียนที่เลือก
    if (!created.include_all_courses && Array.isArray(course_ids) && course_ids.length > 0) {
      const rows = course_ids.map((course_id: string) => ({
        package_id: created.id,
        course_id,
      }));
      const { error: cErr } = await supabase.from("package_courses").insert(rows);
      if (cErr) throw cErr;
    }

    // ผูก App / เครื่องมือที่เลือก
    if (!created.include_all_apps && Array.isArray(app_ids) && app_ids.length > 0) {
      const rows = app_ids.map((app_id: string) => ({
        package_id: created.id,
        app_id,
      }));
      const { error: aErr } = await supabase.from("package_apps").insert(rows);
      if (aErr) throw aErr;
    }

    return NextResponse.json({
      success: true,
      message: `สร้างแพ็กเกจ "${created.name}" สำเร็จแล้ว`,
      package: {
        ...created,
        course_ids: Array.isArray(course_ids) ? course_ids : [],
        app_ids: Array.isArray(app_ids) ? app_ids : [],
      },
    });
  } catch (err: any) {
    console.error("POST /api/admin/packages error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถสร้างแพ็กเกจได้" },
      { status: 500 }
    );
  }
}

// PATCH: แก้ไขแพ็กเกจ หรือสลับสถานะเปิด-ปิด (is_active / is_popular)
export async function PATCH(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  const { supabase } = auth;

  try {
    const body = await request.json();
    const { id, course_ids, app_ids, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: "กรุณาระบุ ID ของแพ็กเกจ" }, { status: 400 });
    }

    const patchData: Record<string, any> = { updated_at: new Date().toISOString() };

    if (updates.slug !== undefined) patchData.slug = sanitizeSlug(updates.slug);
    if (updates.name !== undefined) patchData.name = String(updates.name).trim();
    if (updates.badge !== undefined) patchData.badge = String(updates.badge || "");
    if (updates.description !== undefined) patchData.description = String(updates.description || "");
    if (updates.price !== undefined) patchData.price = Number(updates.price) || 0;
    if (updates.period_label !== undefined) patchData.period_label = String(updates.period_label || "/ เดือน");
    if (updates.tier !== undefined) patchData.tier = updates.tier === "premium" ? "premium" : "standard";
    if (updates.interval !== undefined) {
      patchData.interval =
        updates.interval === "yearly" || updates.interval === "lifetime"
          ? updates.interval
          : "monthly";
    }
    if (updates.duration_type !== undefined) {
      const dt =
        updates.duration_type === "fixed_date" || updates.duration_type === "lifetime"
          ? updates.duration_type
          : "duration";
      patchData.duration_type = dt;
      patchData.duration_days =
        dt === "duration" ? Math.max(1, Number(updates.duration_days) || 30) : null;
      patchData.fixed_expires_at =
        dt === "fixed_date" && updates.fixed_expires_at ? updates.fixed_expires_at : null;
    } else {
      if (updates.duration_days !== undefined) patchData.duration_days = updates.duration_days;
      if (updates.fixed_expires_at !== undefined) patchData.fixed_expires_at = updates.fixed_expires_at;
    }

    if (updates.features !== undefined) {
      patchData.features = Array.isArray(updates.features) ? updates.features.filter(Boolean) : [];
    }
    if (updates.include_all_courses !== undefined) {
      patchData.include_all_courses = Boolean(updates.include_all_courses);
    }
    if (updates.include_all_apps !== undefined) {
      patchData.include_all_apps = Boolean(updates.include_all_apps);
    }
    if (updates.extra_tools !== undefined) {
      patchData.extra_tools = Array.isArray(updates.extra_tools)
        ? updates.extra_tools.filter(Boolean)
        : [];
    }
    if (updates.max_devices !== undefined) {
      patchData.max_devices = Math.max(1, Number(updates.max_devices) || 1);
    }
    if (updates.affiliate_commission_pct !== undefined) {
      patchData.affiliate_commission_pct = Math.max(
        0,
        Math.min(100, Number(updates.affiliate_commission_pct) ?? 10)
      );
    }
    if (updates.is_popular !== undefined) patchData.is_popular = Boolean(updates.is_popular);
    if (updates.is_active !== undefined) patchData.is_active = Boolean(updates.is_active);
    if (updates.order_number !== undefined) patchData.order_number = Number(updates.order_number) || 0;

    const { data: updated, error: updateError } = await supabase
      .from("packages")
      .update(patchData)
      .eq("id", id)
      .select("*")
      .single();

    if (updateError) throw updateError;

    // ซิงค์รายการคอร์สเรียนใหม่ถ้ามีการส่ง course_ids มา
    if (Array.isArray(course_ids)) {
      await supabase.from("package_courses").delete().eq("package_id", id);
      if (!updated.include_all_courses && course_ids.length > 0) {
        const rows = course_ids.map((course_id: string) => ({
          package_id: id,
          course_id,
        }));
        const { error: cErr } = await supabase.from("package_courses").insert(rows);
        if (cErr) throw cErr;
      }
    }

    // ซิงค์รายการ App ใหม่ถ้ามีการส่ง app_ids มา
    if (Array.isArray(app_ids)) {
      await supabase.from("package_apps").delete().eq("package_id", id);
      if (!updated.include_all_apps && app_ids.length > 0) {
        const rows = app_ids.map((app_id: string) => ({
          package_id: id,
          app_id,
        }));
        const { error: aErr } = await supabase.from("package_apps").insert(rows);
        if (aErr) throw aErr;
      }
    }

    return NextResponse.json({
      success: true,
      message: `อัปเดตแพ็กเกจ "${updated.name}" เรียบร้อยแล้ว`,
      package: updated,
    });
  } catch (err: any) {
    console.error("PATCH /api/admin/packages error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถอัปเดตแพ็กเกจได้" },
      { status: 500 }
    );
  }
}

// DELETE: ลบแพ็กเกจ
export async function DELETE(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  const { supabase } = auth;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "กรุณาระบุ ID ของแพ็กเกจที่ต้องการลบ" }, { status: 400 });
    }

    const { error } = await supabase.from("packages").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: "ลบแพ็กเกจเรียบร้อยแล้ว",
    });
  } catch (err: any) {
    console.error("DELETE /api/admin/packages error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถลบแพ็กเกจได้" },
      { status: 500 }
    );
  }
}
