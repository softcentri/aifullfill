import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getWeeklyFlowPassword } from "@/lib/flow-password";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        isAuthenticated: false,
        isAdmin: false,
        hasActiveSubscription: false,
        tier: null,
        package: null,
        includeAllCourses: false,
        allowedCourseIds: [],
        includeAllApps: false,
        allowedAppIds: [],
        allowedAppSlugs: [],
        extraTools: [],
        keyAllowedTools: null,
      });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    const isAdmin = profile?.role === "admin";
    if (isAdmin) {
      return NextResponse.json({
        isAuthenticated: true,
        isAdmin: true,
        hasActiveSubscription: true,
        tier: "premium",
        package: null,
        includeAllCourses: true,
        allowedCourseIds: [],
        includeAllApps: true,
        allowedAppIds: [],
        allowedAppSlugs: [],
        extraTools: [
          "mcp_server",
          "source_code_all",
          "ai_gems_basic",
          "ai_gems_pro",
          "prompt_library",
          "future_tools",
          "vip_community",
          "priority_support",
        ],
        keyAllowedTools: null,
        flowPassword: getWeeklyFlowPassword(),
      });
    }

    const nowIso = new Date().toISOString();
    const [{ data: sub }, { data: userKey }] = await Promise.all([
      supabase
        .from("user_subscriptions")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "active")
        .gt("current_period_end", nowIso)
        .order("current_period_end", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("user_api_keys")
        .select("is_active, allowed_tools")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (!sub) {
      return NextResponse.json({
        isAuthenticated: true,
        isAdmin: false,
        hasActiveSubscription: false,
        tier: null,
        package: null,
        includeAllCourses: false,
        allowedCourseIds: [],
        includeAllApps: false,
        allowedAppIds: [],
        allowedAppSlugs: [],
        extraTools: [],
        keyAllowedTools: userKey?.allowed_tools || null,
      });
    }

    // ถ้า Subscription ผูกกับ package_id
    if (sub.package_id) {
      const [{ data: pkg }, { data: pkgCourses }, { data: pkgApps }] = await Promise.all([
        supabase.from("packages").select("*").eq("id", sub.package_id).maybeSingle(),
        supabase
          .from("package_courses")
          .select("course_id")
          .eq("package_id", sub.package_id),
        supabase
          .from("package_apps")
          .select("app_id, mcp_servers:app_id(slug)")
          .eq("package_id", sub.package_id),
      ]);

      return NextResponse.json({
        isAuthenticated: true,
        isAdmin: false,
        hasActiveSubscription: true,
        tier: pkg?.tier || sub.tier,
        package: pkg
          ? {
              id: pkg.id,
              slug: pkg.slug,
              name: pkg.name,
              tier: pkg.tier,
            }
          : null,
        includeAllCourses: Boolean(pkg?.include_all_courses),
        allowedCourseIds: (pkgCourses || []).map((c: any) => c.course_id),
        includeAllApps: Boolean(pkg?.include_all_apps),
        allowedAppIds: (pkgApps || []).map((a: any) => a.app_id),
        allowedAppSlugs: (pkgApps || [])
          .map((a: any) => a.mcp_servers?.slug)
          .filter(Boolean),
        extraTools: Array.isArray(pkg?.extra_tools) ? pkg.extra_tools : [],
        keyAllowedTools: userKey?.allowed_tools || null,
        flowPassword: getWeeklyFlowPassword(),
      });
    }

    // กรณี Legacy Subscription (ยังไม่มี package_id) ใช้ตาม tier
    const isPremium = sub.tier === "premium";
    return NextResponse.json({
      isAuthenticated: true,
      isAdmin: false,
      hasActiveSubscription: true,
      tier: sub.tier,
      package: null,
      includeAllCourses: isPremium,
      allowedCourseIds: [],
      includeAllApps: isPremium,
      allowedAppIds: [],
      allowedAppSlugs: [],
      extraTools: isPremium
        ? ["mcp_server", "source_code_all", "ai_gems_pro", "prompt_library"]
        : ["mcp_server", "ai_gems_basic", "prompt_library"],
      keyAllowedTools: userKey?.allowed_tools || null,
      legacyTierFallback: true,
      flowPassword: getWeeklyFlowPassword(),
    });
  } catch (err: any) {
    console.error("GET /api/me/entitlements error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load entitlements" },
      { status: 500 }
    );
  }
}
