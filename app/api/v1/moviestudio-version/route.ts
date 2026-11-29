import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

function normalizeVersion(raw: string | null | undefined): string {
  const cleaned = String(raw || "2.1.0").trim().replace(/^v/i, "");
  return /^\d+\.\d+\.\d+/.test(cleaned) ? cleaned : "2.1.0";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get("slug") || "moviestudio-portable").trim().toLowerCase();
    const reqOs = (searchParams.get("os") || "").trim().toLowerCase();

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("mcp_servers")
      .select("slug, name, min_version, release_notes, download_url, download_links, updated_at")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      console.error("GET /api/v1/moviestudio-version supabase error:", error);
    }

    const latestVersion = normalizeVersion(data?.min_version || "2.1.0");
    const toolsPageUrl = "https://aifullfill.com/tools";
    const links: Array<{ os?: string; label?: string; version?: string; file_size?: string; url?: string }> =
      Array.isArray(data?.download_links) ? data.download_links : [];

    // แยกลิงก์ดาวน์โหลดตามระบบปฏิบัติการ (Windows, macOS, Linux)
    const findUrlByOs = (osKeywords: string[]) => {
      const found = links.find((l) => {
        const osName = String(l?.os || "").toLowerCase();
        return osKeywords.some((k) => osName.includes(k)) && l?.url && l.url !== "#";
      });
      return found?.url || null;
    };

    const downloads = {
      windows: findUrlByOs(["win"]),
      macos: findUrlByOs(["mac", "darwin", "osx"]),
      linux: findUrlByOs(["linux"]),
    };

    // หากแอปส่ง ?os=win32 | darwin | linux มา ให้คืน downloadUrl ที่ตรงกับเครื่องนั้นทันที
    let matchedOsUrl: string | null = null;
    if (reqOs.includes("win")) matchedOsUrl = downloads.windows;
    else if (reqOs.includes("mac") || reqOs.includes("darwin")) matchedOsUrl = downloads.macos;
    else if (reqOs.includes("linux")) matchedOsUrl = downloads.linux;

    const primaryDownloadUrl =
      matchedOsUrl ||
      (data?.download_url && data.download_url !== "#" ? data.download_url : null) ||
      downloads.windows ||
      toolsPageUrl;

    return NextResponse.json({
      ok: true,
      app: slug,
      name: data?.name || "MovieStudio Portable",
      latestVersion,
      releaseNotes: data?.release_notes || "",
      downloadUrl: primaryDownloadUrl,
      downloads,
      downloadLinks: links,
      toolsPageUrl,
      updatedAt: data?.updated_at || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        latestVersion: "2.1.0",
        releaseNotes: "",
        downloadUrl: "https://aifullfill.com/tools",
        error: err.message,
      },
      { status: 200 }
    );
  }
}
