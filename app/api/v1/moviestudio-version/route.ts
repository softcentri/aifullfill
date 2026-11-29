import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

function normalizeVersion(raw: string | null | undefined): string {
  const cleaned = String(raw || "2.1.0").trim().replace(/^v/i, "");
  return /^\d+\.\d+\.\d+/.test(cleaned) ? cleaned : "2.1.0";
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("mcp_servers")
      .select("slug, name, min_version, download_url, download_links, updated_at")
      .eq("slug", "moviestudio-portable")
      .maybeSingle();

    const latestVersion = normalizeVersion(data?.min_version || "2.1.0");
    const toolsPageUrl = "https://aifullfill.com/tools";
    const downloadUrl =
      data?.download_url && data.download_url !== "#" ? data.download_url : toolsPageUrl;

    return NextResponse.json({
      ok: true,
      app: "moviestudio-portable",
      latestVersion,
      downloadUrl,
      downloadLinks: Array.isArray(data?.download_links) ? data.download_links : [],
      toolsPageUrl,
      updatedAt: data?.updated_at || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, latestVersion: "2.1.0", downloadUrl: "https://aifullfill.com/tools", error: err.message },
      { status: 200 }
    );
  }
}
