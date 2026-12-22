import { NextResponse } from "next/server";
import { verifyAdmin } from "@/utils/supabase/admin-auth";

export const dynamic = "force-dynamic";

function sanitizeCode(raw: string): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
}

// GET: ดึงรายการโปรโมชั่น / โค้ดส่วนลดทั้งหมด (Admin)
export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const { data, error } = await auth.supabase
      .from("promotions")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ promotions: data || [] });
  } catch (err: any) {
    console.error("GET /api/admin/promotions error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถดึงรายการโปรโมชั่นได้" },
      { status: 500 }
    );
  }
}

// POST: สร้างโค้ดส่วนลดใหม่ (Admin)
export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const body = await request.json();
    const code = sanitizeCode(body.code);
    const name = String(body.name || "").trim();

    if (!code || code.length < 2 || !name) {
      return NextResponse.json(
        { error: "กรุณาระบุโค้ดส่วนลด (อย่างน้อย 2 ตัวอักษร) และชื่อโปรโมชั่น" },
        { status: 400 }
      );
    }

    const discountType = body.discount_type === "fixed" ? "fixed" : "percent";
    const discountValue = Number(body.discount_value);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json(
        { error: "มูลค่าส่วนลดต้องมากกว่า 0" },
        { status: 400 }
      );
    }
    if (discountType === "percent" && discountValue > 100) {
      return NextResponse.json(
        { error: "ส่วนลดแบบเปอร์เซ็นต์ต้องไม่เกิน 100%" },
        { status: 400 }
      );
    }

    const payload = {
      code,
      name,
      description: String(body.description || "").trim(),
      discount_type: discountType,
      discount_value: discountValue,
      max_discount_amount:
        body.max_discount_amount !== "" &&
        body.max_discount_amount !== null &&
        body.max_discount_amount !== undefined
          ? Math.max(0, Number(body.max_discount_amount))
          : null,
      min_order_amount: Math.max(0, Number(body.min_order_amount) || 0),
      applicable_package_slugs: Array.isArray(body.applicable_package_slugs)
        ? body.applicable_package_slugs.filter(Boolean)
        : [],
      max_uses:
        body.max_uses !== "" && body.max_uses !== null && body.max_uses !== undefined
          ? Math.max(1, Math.floor(Number(body.max_uses)))
          : null,
      starts_at: body.starts_at ? new Date(body.starts_at).toISOString() : null,
      expires_at: body.expires_at ? new Date(body.expires_at).toISOString() : null,
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : true,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await auth.supabase
      .from("promotions")
      .insert(payload)
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: `สร้างโค้ดส่วนลด "${data.code}" เรียบร้อยแล้ว`,
      promotion: data,
    });
  } catch (err: any) {
    console.error("POST /api/admin/promotions error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถสร้างโค้ดส่วนลดได้" },
      { status: 500 }
    );
  }
}

// PATCH: แก้ไขหรือสลับสถานะโค้ดส่วนลด (Admin)
export async function PATCH(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: "ต้องระบุ id ของโปรโมชั่น" }, { status: 400 });
    }

    const cleanUpdates: any = {
      updated_at: new Date().toISOString(),
    };

    if (updates.code !== undefined) cleanUpdates.code = sanitizeCode(updates.code);
    if (updates.name !== undefined) cleanUpdates.name = String(updates.name || "").trim();
    if (updates.description !== undefined)
      cleanUpdates.description = String(updates.description || "").trim();
    if (updates.discount_type !== undefined)
      cleanUpdates.discount_type = updates.discount_type === "fixed" ? "fixed" : "percent";
    if (updates.discount_value !== undefined)
      cleanUpdates.discount_value = Math.max(0, Number(updates.discount_value));
    if (updates.max_discount_amount !== undefined) {
      cleanUpdates.max_discount_amount =
        updates.max_discount_amount === "" || updates.max_discount_amount === null
          ? null
          : Math.max(0, Number(updates.max_discount_amount));
    }
    if (updates.min_order_amount !== undefined)
      cleanUpdates.min_order_amount = Math.max(0, Number(updates.min_order_amount) || 0);
    if (Array.isArray(updates.applicable_package_slugs))
      cleanUpdates.applicable_package_slugs = updates.applicable_package_slugs.filter(Boolean);
    if (updates.max_uses !== undefined) {
      cleanUpdates.max_uses =
        updates.max_uses === "" || updates.max_uses === null
          ? null
          : Math.max(1, Math.floor(Number(updates.max_uses)));
    }
    if (updates.starts_at !== undefined)
      cleanUpdates.starts_at = updates.starts_at ? new Date(updates.starts_at).toISOString() : null;
    if (updates.expires_at !== undefined)
      cleanUpdates.expires_at = updates.expires_at ? new Date(updates.expires_at).toISOString() : null;
    if (updates.is_active !== undefined) cleanUpdates.is_active = Boolean(updates.is_active);

    const { data, error } = await auth.supabase
      .from("promotions")
      .update(cleanUpdates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: `อัปเดตโค้ดส่วนลด "${data.code}" เรียบร้อยแล้ว`,
      promotion: data,
    });
  } catch (err: any) {
    console.error("PATCH /api/admin/promotions error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถอัปเดตโค้ดส่วนลดได้" },
      { status: 500 }
    );
  }
}

// DELETE: ลบโค้ดส่วนลด (Admin)
export async function DELETE(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ต้องระบุ id ของโปรโมชั่น" }, { status: 400 });
    }

    const { error } = await auth.supabase.from("promotions").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: "ลบโค้ดส่วนลดเรียบร้อยแล้ว",
    });
  } catch (err: any) {
    console.error("DELETE /api/admin/promotions error:", err);
    return NextResponse.json(
      { error: err.message || "ไม่สามารถลบโค้ดส่วนลดได้" },
      { status: 500 }
    );
  }
}
