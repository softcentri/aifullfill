import { NextResponse } from "next/server";
import { verifyAdmin } from "@/utils/supabase/admin-auth";
import { createClient } from "@/utils/supabase/server";

// GET: ดึงรายการ App ทั้งหมด (ใช้ได้ทั้งหน้า /tools และหน้า /admin)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("all") === "true";

    const supabase = await createClient();
    let query = supabase
      .from("mcp_servers")
      .select("*")
      .order("order_number", { ascending: true })
      .order("created_at", { ascending: true });

    if (!includeInactive) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ apps: data || [] });
  } catch (err: any) {
    console.error("GET /api/admin/apps error:", err);
    return NextResponse.json({ error: err.message || "ไม่สามารถดึงรายการ App ได้" }, { status: 500 });
  }
}

// POST: เพิ่ม App ใหม่เข้าระบบ (เฉพาะ Admin)
export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      slug,
      name,
      description,
      release_notes,
      app_type,
      category,
      download_url,
      download_links,
      required_tier,
      is_active,
      min_version,
      os,
      file_size,
      badge,
      order_number,
      price,
      cover_url,
      detail_content,
      detail_video_url,
      detail_images,
    } = body;

    if (!slug || !name) {
      return NextResponse.json({ error: "กรุณาระบุรหัส App (slug) และชื่อ App" }, { status: 400 });
    }

    const cleanSlug = String(slug)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "-");

    const masterVersion = String(min_version || "2.1.0").trim().replace(/^v/i, "");

    const cleanLinks = Array.isArray(download_links)
      ? download_links
          .filter((l: any) => l && (l.url || l.label))
          .map((l: any) => ({
            ...l,
            version: l.version ? String(l.version).trim().replace(/^v/i, "") : masterVersion,
          }))
      : [];

    const primaryUrl =
      download_url && download_url !== "#"
        ? download_url
        : cleanLinks.find((l: any) => l.url && l.url !== "#")?.url || download_url || "#";

    const derivedOs =
      cleanLinks.length > 0
        ? Array.from(new Set(cleanLinks.map((l: any) => l.os))).join(" / ")
        : os || "Windows / Mac";

    const { data, error } = await auth.supabase
      .from("mcp_servers")
      .insert({
        slug: cleanSlug,
        name: String(name).trim(),
        description: description || "",
        release_notes: release_notes || "",
        app_type: app_type || "desktop",
        category: category || "AI Video Studio",
        download_url: primaryUrl,
        download_links: cleanLinks,
        required_tier: required_tier === "premium" ? "premium" : "standard",
        is_active: is_active !== undefined ? Boolean(is_active) : true,
        min_version: masterVersion,
        os: derivedOs,
        file_size: cleanLinks[0]?.file_size || file_size || "-",
        badge: badge || "APP",
        order_number: Number(order_number) || 0,
        price: Math.max(0, Number(price) || 0),
        cover_url: cover_url ? String(cover_url).trim() : null,
        detail_content: detail_content ? String(detail_content).trim() : null,
        detail_video_url: detail_video_url ? String(detail_video_url).trim() : null,
        detail_images: Array.isArray(detail_images)
          ? detail_images.map((u: any) => String(u || "").trim()).filter(Boolean)
          : [],
        updated_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: `เพิ่มแอปพลิเคชัน "${data.name}" (v${data.min_version}) สำเร็จแล้ว`,
      app: data,
    });
  } catch (err: any) {
    console.error("POST /api/admin/apps error:", err);
    return NextResponse.json({ error: err.message || "ไม่สามารถเพิ่ม App ได้" }, { status: 500 });
  }
}

// PATCH: แก้ไขข้อมูล App หรือสลับสถานะเปิด/ปิด (Master Kill-Switch)
export async function PATCH(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: "ต้องระบุ id ของ App ที่ต้องการแก้ไข" }, { status: 400 });
    }

    if (updates.slug) {
      updates.slug = String(updates.slug)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-");
    }

    if (updates.min_version) {
      updates.min_version = String(updates.min_version).trim().replace(/^v/i, "");
    }

    if (updates.price !== undefined) {
      updates.price = Math.max(0, Number(updates.price) || 0);
    }

    if (updates.cover_url !== undefined) {
      updates.cover_url = updates.cover_url ? String(updates.cover_url).trim() : null;
    }

    if (updates.detail_content !== undefined) {
      updates.detail_content = updates.detail_content ? String(updates.detail_content).trim() : null;
    }

    if (updates.detail_video_url !== undefined) {
      updates.detail_video_url = updates.detail_video_url ? String(updates.detail_video_url).trim() : null;
    }

    if (updates.detail_images !== undefined) {
      updates.detail_images = Array.isArray(updates.detail_images)
        ? updates.detail_images.map((u: any) => String(u || "").trim()).filter(Boolean)
        : [];
    }

    if (Array.isArray(updates.download_links)) {
      const masterVer = updates.min_version;
      updates.download_links = updates.download_links
        .filter((l: any) => l && (l.url || l.label))
        .map((l: any) => ({
          ...l,
          version: masterVer || (l.version ? String(l.version).trim().replace(/^v/i, "") : "2.1.0"),
        }));

      const firstValidUrl = updates.download_links.find((l: any) => l.url && l.url !== "#")?.url;
      if (firstValidUrl) {
        updates.download_url = firstValidUrl;
      }
      if (updates.download_links.length > 0) {
        updates.os = Array.from(new Set(updates.download_links.map((l: any) => l.os))).join(" / ");
        updates.file_size = updates.download_links[0]?.file_size || updates.file_size || "-";
      }
    }

    updates.updated_at = new Date().toISOString();

    const { data, error } = await auth.supabase
      .from("mcp_servers")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: `อัปเดตข้อมูล "${data.name}" (เวอร์ชัน ${data.min_version}) เรียบร้อยแล้ว`,
      app: data,
    });
  } catch (err: any) {
    console.error("PATCH /api/admin/apps error:", err);
    return NextResponse.json({ error: err.message || "ไม่สามารถอัปเดต App ได้" }, { status: 500 });
  }
}

// DELETE: ลบ App ออกจากระบบ (เฉพาะ Admin)
export async function DELETE(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ต้องระบุ id ของ App ที่ต้องการลบ" }, { status: 400 });
    }

    const { error } = await auth.supabase.from("mcp_servers").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: "ลบรายการ App ออกจากระบบเรียบร้อยแล้ว",
    });
  } catch (err: any) {
    console.error("DELETE /api/admin/apps error:", err);
    return NextResponse.json({ error: err.message || "ไม่สามารถลบ App ได้" }, { status: 500 });
  }
}
