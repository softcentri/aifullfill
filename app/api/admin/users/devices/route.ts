import crypto from "crypto";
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
    const { keyId, targetUserId, action, maxDevices, allowedTools, isActive } = body;

    // กรณีผู้ใช้ยังไม่มี API Key แต่แอดมินต้องการกำหนดสิทธิ์ App หรือโควตาเครื่องล่วงหน้า
    if (action === "create_key_for_user") {
      if (!targetUserId) {
        return NextResponse.json({ error: "ต้องระบุ targetUserId" }, { status: 400 });
      }

      const { data: existing } = await supabase
        .from("user_api_keys")
        .select("*")
        .eq("user_id", targetUserId)
        .limit(1)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({
          success: true,
          message: "ผู้ใช้นี้มี API Key อยู่แล้ว",
          apiKey: existing,
        });
      }

      const rawRandom = crypto.randomBytes(18).toString("hex");
      const fullKey = `aff_live_${rawRandom}`;
      const prefix = fullKey.substring(0, 14);

      const { data: created, error: createErr } = await supabase
        .from("user_api_keys")
        .insert({
          user_id: targetUserId,
          key_hash: fullKey,
          key_prefix: prefix,
          name: "Default Agent Key",
          is_active: true,
          max_devices: Number(maxDevices) || 2,
          devices: [],
          allowed_tools: Array.isArray(allowedTools) ? allowedTools : null,
        })
        .select("*")
        .single();

      if (createErr) throw createErr;

      return NextResponse.json({
        success: true,
        message: "สร้าง API Key และกำหนดสิทธิ์เริ่มต้นให้สมาชิกเรียบร้อยแล้ว",
        apiKey: created,
      });
    }

    if (!keyId || !action) {
      return NextResponse.json(
        { error: "ต้องระบุ keyId และ action (reset | update_max | update_tools | toggle_active)" },
        { status: 400 }
      );
    }

    if (action === "reset") {
      const { error } = await supabase
        .from("user_api_keys")
        .update({ devices: [] })
        .eq("id", keyId);

      if (error) throw error;

      return NextResponse.json({
        success: true,
        message: "ล้างรายการอุปกรณ์ที่ผูกไว้เรียบร้อยแล้ว ผู้ใช้สามารถนำคีย์ไปผูกกับคอมพิวเตอร์เครื่องใหม่ได้ทันที",
      });
    } else if (action === "update_max") {
      const num = parseInt(maxDevices, 10);
      if (isNaN(num) || num < 1 || num > 50) {
        return NextResponse.json({ error: "จำนวนอุปกรณ์ต้องเป็นตัวเลขระหว่าง 1 ถึง 50" }, { status: 400 });
      }

      const { error } = await supabase
        .from("user_api_keys")
        .update({ max_devices: num })
        .eq("id", keyId);

      if (error) throw error;

      return NextResponse.json({
        success: true,
        message: `อัปเดตโควตาจำนวนเครื่องสูงสุดเป็น ${num} เครื่องเรียบร้อยแล้ว`,
      });
    } else if (action === "update_tools") {
      // allowedTools === null หมายถึง อนุญาตทุก App ตามแพ็กเกจสมาชิก
      // allowedTools === ['__NONE__'] หมายถึง บล็อกทุก App
      // allowedTools === ['moviestudio-portable', ...] หมายถึง อนุญาตเฉพาะ App ที่ระบุ
      const cleanTools =
        allowedTools === null
          ? null
          : Array.isArray(allowedTools)
          ? allowedTools.map((t: any) => String(t).trim()).filter(Boolean)
          : null;

      const { error } = await supabase
        .from("user_api_keys")
        .update({ allowed_tools: cleanTools })
        .eq("id", keyId);

      if (error) throw error;

      return NextResponse.json({
        success: true,
        message:
          cleanTools === null
            ? "ตั้งค่าสิทธิ์ให้ใช้งานได้ทุก App ตามแพ็กเกจสมาชิกเรียบร้อยแล้ว"
            : cleanTools.includes("__NONE__")
            ? "ระงับสิทธิ์การเข้าใช้ App ทั้งหมดของคีย์นี้เรียบร้อยแล้ว"
            : `บันทึกสิทธิ์เข้าใช้งาน App (${cleanTools.join(", ")}) เรียบร้อยแล้ว`,
      });
    } else if (action === "toggle_active") {
      const nextActive = Boolean(isActive);
      const { error } = await supabase
        .from("user_api_keys")
        .update({ is_active: nextActive })
        .eq("id", keyId);

      if (error) throw error;

      return NextResponse.json({
        success: true,
        message: nextActive ? "เปิดใช้งาน API Key เรียบร้อยแล้ว" : "ระงับการใช้งาน API Key นี้เรียบร้อยแล้ว",
      });
    } else {
      return NextResponse.json(
        { error: "คำสั่ง action ไม่ถูกต้อง (reset | update_max | update_tools | toggle_active)" },
        { status: 400 }
      );
    }
  } catch (err: any) {
    console.error("Admin Manage Devices Error:", err);
    return NextResponse.json({ error: err.message || "Failed to manage devices" }, { status: 500 });
  }
}
