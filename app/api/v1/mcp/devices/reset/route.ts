import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { apiKey } = body;

    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing API Key", message: "กรุณาระบุ apiKey" },
        { status: 400 }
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

    const { data: rpcResult, error: rpcError } = await supabase.rpc("reset_devices_by_api_key", {
      p_api_key: String(apiKey).trim(),
    });

    if (rpcError) {
      return NextResponse.json(
        { error: "Reset Error", message: rpcError.message },
        { status: 500 }
      );
    }

    const status = rpcResult?.status || (rpcResult?.success ? 200 : 403);
    const { status: _omit, ...payload } = rpcResult || {};

    return NextResponse.json(payload, { status });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Server Error", message: err.message },
      { status: 500 }
    );
  }
}
