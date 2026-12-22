import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { data, error } = await supabase.rpc("request_affiliate_payout");

    if (error) {
      return NextResponse.json(
        { error: error.message || "ไม่สามารถส่งคำขอถอนเงินได้" },
        { status: 400 }
      );
    }

    const amount = Number(data?.amount || 0);

    return NextResponse.json({
      success: true,
      message:
        "ส่งคำขอถอนเงินจำนวน ฿" +
        amount.toLocaleString() +
        " เรียบร้อยแล้ว ทีมงานจะดำเนินการโอนเงินให้ภายใน 24-48 ชม.",
    });
  } catch (err: any) {
    console.error("Affiliate Payout Error:", err);
    return NextResponse.json({ error: err.message || "Failed to request payout" }, { status: 500 });
  }
}
