import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login?redirect=/api/tools/moviestudio-sso`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, email")
    .eq("user_id", user.id)
    .single();

  const isAdmin = profile?.role === "admin";
  let tier = "standard";
  let expiresAt = "2099-12-31T23:59:59Z";

  if (!isAdmin) {
    // 1) ตรวจสอบว่าแอป moviestudio-cloud เปิดใช้งานอยู่ในระบบหรือไม่
    const { data: cloudApp } = await supabase
      .from("mcp_servers")
      .select("is_active, required_tier")
      .eq("slug", "moviestudio-cloud")
      .maybeSingle();

    if (cloudApp && !cloudApp.is_active) {
      return NextResponse.redirect(`${origin}/tools?error=app_disabled`);
    }

    // 2) ตรวจสอบว่าผู้ใช้ถูกจำกัดสิทธิ์ราย App (allowed_tools) หรือไม่
    const { data: userKey } = await supabase
      .from("user_api_keys")
      .select("is_active, allowed_tools")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (userKey) {
      if (!userKey.is_active) {
        return NextResponse.redirect(`${origin}/pricing?reason=key_suspended`);
      }
      if (
        Array.isArray(userKey.allowed_tools) &&
        userKey.allowed_tools.length > 0 &&
        (userKey.allowed_tools.includes("__NONE__") || !userKey.allowed_tools.includes("moviestudio-cloud"))
      ) {
        return NextResponse.redirect(`${origin}/pricing?reason=moviestudio_not_allowed`);
      }
    }

    // 3) ตรวจสอบวันหมดอายุของ Subscription และสิทธิ์จาก Package
    const { data: sub } = await supabase
      .from("user_subscriptions")
      .select("tier, status, current_period_end, package_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .gt("current_period_end", new Date().toISOString())
      .order("current_period_end", { ascending: false })
      .limit(1)
      .single();

    if (!sub) {
      return NextResponse.redirect(`${origin}/pricing?reason=moviestudio_expired`);
    }

    if (sub.package_id) {
      const { data: pkg } = await supabase
        .from("packages")
        .select("include_all_apps")
        .eq("id", sub.package_id)
        .maybeSingle();

      if (pkg && !pkg.include_all_apps) {
        const { data: appRow } = await supabase
          .from("mcp_servers")
          .select("id")
          .eq("slug", "moviestudio-cloud")
          .maybeSingle();

        if (appRow) {
          const { data: allowedApp } = await supabase
            .from("package_apps")
            .select("app_id")
            .eq("package_id", sub.package_id)
            .eq("app_id", appRow.id)
            .maybeSingle();

          if (!allowedApp) {
            return NextResponse.redirect(`${origin}/pricing?reason=moviestudio_not_allowed`);
          }
        }
      }
    }

    tier = sub.tier || "standard";
    expiresAt = sub.current_period_end;
  }

  const ssoSecret = process.env.MOVIESTUDIO_SSO_SECRET;
  if (!ssoSecret) {
    return NextResponse.json(
      { error: "MOVIESTUDIO_SSO_SECRET is not configured on Vercel." },
      { status: 500 }
    );
  }

  const payload = Buffer.from(
    JSON.stringify({
      uid: user.id,
      email: profile?.email || user.email || "",
      name: profile?.full_name || user.email?.split("@")[0] || "Member",
      role: isAdmin ? "admin" : "user",
      tier,
      expires_at: expiresAt,
      iat: Date.now(),
      exp: Date.now() + 5 * 60 * 1000,
    })
  ).toString("base64url");

  const sig = crypto.createHmac("sha256", ssoSecret).update(payload).digest("base64url");
  const token = `${payload}.${sig}`;
  const studioUrl = (process.env.NEXT_PUBLIC_MOVIESTUDIO_URL || "https://studio.aifullfill.com").replace(/\/+$/, "");

  return NextResponse.redirect(`${studioUrl}/api/auth/sso?token=${encodeURIComponent(token)}`);
}
