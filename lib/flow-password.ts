export interface WeeklyFlowPasswordInfo {
  password: string;
  weekIdx: number;
  nextResetBkk: string;
}

/**
 * คำนวณรหัสผ่านหมุนเวียนรายสัปดาห์สำหรับแอป Google Flow ทั้ง 5 ตัว
 * รีเซ็ตทุกวันจันทร์ เวลา 00:00 น. (Asia/Bangkok)
 */
export function getWeeklyFlowPassword(): WeeklyFlowPasswordInfo {
  const BKK_OFFSET_MS = 7 * 3600 * 1000;
  const WEEK_MS = 7 * 24 * 3600 * 1000;
  const epochMonday = Date.UTC(2026, 0, 5);

  const bkkNow = new Date(Date.now() + BKK_OFFSET_MS);
  const weekIdx = Math.floor((bkkNow.getTime() - epochMonday) / WEEK_MS);

  const seed = "AIF-FLOW-2026-WK-" + weekIdx;
  let h1 = 2166136261 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i * 31), 2246822519) >>> 0;
  }

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  let v = (h1 ^ h2) >>> 0;
  for (let i = 0; i < 6; i++) {
    code += chars[v % chars.length];
    v = Math.floor(v / chars.length) + ((h1 >>> (i * 3)) & 0xff);
  }

  const nextResetUtcMs = epochMonday + (weekIdx + 1) * WEEK_MS - BKK_OFFSET_MS;
  return {
    password: "AIF-" + code,
    weekIdx,
    nextResetBkk: new Date(nextResetUtcMs).toLocaleString("th-TH", {
      timeZone: "Asia/Bangkok",
      dateStyle: "medium",
      timeStyle: "short",
    }),
  };
}
