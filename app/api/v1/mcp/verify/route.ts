import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { apiKey, toolName, deviceId, deviceName } = body;

    if (!apiKey) {
      return NextResponse.json(
        {
          authorized: false,
          error: "Missing API Key",
          message: "กรุณาระบุ AIFULLFILL_API_KEY ในการเรียกใช้งานระบบ",
        },
        { status: 401 }
      );
    }

    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {},
        },
      }
    );

    // เรียกใช้ฟังก์ชัน SECURITY DEFINER verify_mcp_license เพื่อให้ Desktop / Portable App
    // ที่ส่งเฉพาะ API Key (ไม่มี Cookie เซสชันเบราว์เซอร์) ตรวจสอบสิทธิ์และผูกเครื่องได้ผ่าน RLS
    const { data: rpcResult, error: rpcError } = await supabase.rpc("verify_mcp_license", {
      p_api_key: String(apiKey).trim(),
      p_tool_name: toolName ? String(toolName).trim() : null,
      p_device_id: deviceId ? String(deviceId).trim() : null,
      p_device_name: deviceName ? String(deviceName).trim() : null,
    });

    if (rpcError) {
      console.error("verify_mcp_license RPC error:", rpcError);
      return NextResponse.json(
        {
          authorized: false,
          error: "Verification Failed",
          message: rpcError.message || "ไม่สามารถตรวจสอบสิทธิ์ API Key ได้",
        },
        { status: 500 }
      );
    }

    const status = rpcResult?.status || (rpcResult?.authorized ? 200 : 403);
    const { status: _omitStatus, ...responsePayload } = rpcResult || {};

    return NextResponse.json(responsePayload, { status });
  } catch (err: any) {
    return NextResponse.json(
      { authorized: false, error: "Internal Server Error", message: err.message },
      { status: 500 }
    );
  }
}
