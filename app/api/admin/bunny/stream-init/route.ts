import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { verifyAdmin } from "@/utils/supabase/admin-auth";

export const dynamic = "force-dynamic";

/**
 * POST: สร้าง Video object ใน Bunny Stream และออก SHA-256 Signature
 * เพื่อให้ Browser อัปโหลดไฟล์วิดีโอตรงเข้า Bunny Stream ผ่าน TUS Protocol
 * (ไม่ติดข้อจำกัด 4.5 MB ของ Vercel Serverless Function และไม่เปิดเผย API Key)
 */
export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error || "Unauthorized" }, { status: 403 });
  }

  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID?.trim();
  const apiKey = process.env.BUNNY_STREAM_API_KEY?.trim();

  if (!libraryId || !apiKey) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า BUNNY_STREAM_LIBRARY_ID หรือ BUNNY_STREAM_API_KEY บนเซิร์ฟเวอร์" },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const title = String(body?.title || "Untitled Lesson").trim().slice(0, 180);

    const createRes = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos`, {
      method: "POST",
      headers: {
        AccessKey: apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ title }),
      cache: "no-store",
    });

    const videoJson: any = await createRes.json().catch(() => null);
    if (!createRes.ok || !videoJson?.guid) {
      return NextResponse.json(
        { error: videoJson?.message || "ไม่สามารถสร้างรายการวิดีโอใน Bunny Stream ได้" },
        { status: createRes.status || 500 }
      );
    }

    const videoId = String(videoJson.guid);
    const expirationTime = Math.floor(Date.now() / 1000) + 60 * 60; // 1 ชั่วโมง
    const signature = createHash("sha256")
      .update(`${libraryId}${apiKey}${expirationTime}${videoId}`)
      .digest("hex");

    return NextResponse.json({
      success: true,
      videoId,
      libraryId,
      expirationTime,
      signature,
      tusEndpoint: "https://video.bunnycdn.com/tusupload",
      embedUrl: `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}`,
    });
  } catch (err: any) {
    console.error("POST /api/admin/bunny/stream-init error:", err);
    return NextResponse.json(
      { error: err.message || "เกิดข้อผิดพลาดในการเชื่อมต่อ Bunny Stream" },
      { status: 500 }
    );
  }
}
