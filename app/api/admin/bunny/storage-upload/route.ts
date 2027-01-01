import { NextResponse } from "next/server";
import { verifyAdmin } from "@/utils/supabase/admin-auth";

export const dynamic = "force-dynamic";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * POST: อัปโหลดไฟล์เอกสาร / รูปภาพ ขึ้น Bunny Storage Zone (ผ่าน Pull Zone CDN)
 * เหมาะกับไฟล์ขนาดไม่เกิน ~4 MB บน Vercel Serverless (ไฟล์ใหญ่แนะนำอัปผ่าน Bunny File Manager)
 */
export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.isAdmin) {
    return NextResponse.json({ error: auth.error || "Unauthorized" }, { status: 403 });
  }

  const storageZone = process.env.BUNNY_STORAGE_ZONE?.trim();
  const hostname = process.env.BUNNY_STORAGE_HOSTNAME?.trim() || "sg.storage.bunnycdn.com";
  const apiKey = process.env.BUNNY_STORAGE_API_KEY?.trim();
  const cdnUrl = process.env.BUNNY_CDN_URL?.trim().replace(/\/+$/, "");

  if (!storageZone || !apiKey || !cdnUrl) {
    return NextResponse.json(
      {
        error:
          "ยังไม่ได้ตั้งค่า BUNNY_STORAGE_ZONE, BUNNY_STORAGE_API_KEY หรือ BUNNY_CDN_URL บนเซิร์ฟเวอร์",
      },
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawFolder = String(formData.get("folder") || "attachments");
    const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, "").replace(/^\/+|\/+$/g, "") || "attachments";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "ไม่พบไฟล์ที่ต้องการอัปโหลด" }, { status: 400 });
    }

    if (file.size > 4.2 * 1024 * 1024) {
      return NextResponse.json(
        {
          error:
            "ไฟล์มีขนาดใหญ่เกิน 4 MB (ขีดจำกัดการอัปโหลดผ่าน Vercel) แนะนำให้อัปโหลดไฟล์ใหญ่ที่ Bunny.net File Manager แล้วนำลิงก์ CDN มาวางแทนครับ",
        },
        { status: 413 }
      );
    }

    const originalName = file.name || "file";
    const ext = originalName.includes(".") ? originalName.split(".").pop()?.toLowerCase() || "bin" : "bin";
    const baseName = originalName
      .replace(/\.[^/.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 40) || "file";

    const remotePath = `${folder}/${baseName}-${Date.now()}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();

    const uploadRes = await fetch(`https://${hostname}/${storageZone}/${remotePath}`, {
      method: "PUT",
      headers: {
        AccessKey: apiKey,
        "Content-Type": file.type || "application/octet-stream",
      },
      body: arrayBuffer,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => "");
      return NextResponse.json(
        { error: `อัปโหลดขึ้น Bunny Storage ไม่สำเร็จ (${uploadRes.status}): ${errText}` },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      url: `${cdnUrl}/${remotePath}`,
      fileSize: formatFileSize(file.size),
      fileType: ext,
      path: remotePath,
    });
  } catch (err: any) {
    console.error("POST /api/admin/bunny/storage-upload error:", err);
    return NextResponse.json(
      { error: err.message || "เกิดข้อผิดพลาดในการอัปโหลดขึ้น Bunny Storage" },
      { status: 500 }
    );
  }
}
