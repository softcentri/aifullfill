import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

// GET: ดึงรายการแพ็กเกจที่เปิดใช้งานอยู่ทั้งหมด (สำหรับหน้า /pricing และ /checkout)
export async function GET() {
  try {
    const supabase = await createClient();

    const { data: packages, error } = await supabase
      .from("packages")
      .select(`
        *,
        package_courses ( course_id ),
        package_apps ( app_id )
      `)
      .eq("is_active", true)
      .order("order_number", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) throw error;

    const formatted = (packages || []).map((pkg: any) => ({
      ...pkg,
      course_ids: (pkg.package_courses || []).map((c: any) => c.course_id),
      app_ids: (pkg.package_apps || []).map((a: any) => a.app_id),
      package_courses: undefined,
      package_apps: undefined,
    }));

    return NextResponse.json({ packages: formatted });
  } catch (err: any) {
    console.error("GET /api/packages error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถดึงข้อมูลแพ็กเกจได้" },
      { status: 500 }
    );
  }
}
