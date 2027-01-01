"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Lock,
  MapPin,
  Users,
  Video,
  Copy,
  Check,
  Sparkles,
  Loader2,
} from "lucide-react";

interface ScheduleItem {
  id: string;
  title: string;
  description: string;
  session_type: "zoom" | "onsite";
  required_tier: "standard" | "premium";
  instructor: string;
  starts_at: string;
  ends_at: string | null;
  location: string;
  max_seats: number | null;
  zoom_url: string | null;
  zoom_meeting_id: string | null;
  zoom_passcode: string | null;
}

const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export function MonthlyLiveSchedule({
  compact = false,
  defaultType = "all",
  title = "ตารางเรียนสดประจำเดือน (On-site & Zoom)",
}: {
  compact?: boolean;
  defaultType?: "all" | "zoom" | "onsite";
  title?: string;
}) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1-12
  const [typeFilter, setTypeFilter] = useState<"all" | "zoom" | "onsite">(defaultType);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [canAccessZoom, setCanAccessZoom] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const monthKey = `${year}-${String(month).padStart(2, "0")}`;

  useEffect(() => {
    setLoading(true);
    const url = compact
      ? `/api/live-schedules?type=${typeFilter}`
      : `/api/live-schedules?month=${monthKey}&type=${typeFilter}`;

    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setSchedules(data.schedules || []);
          setCanAccessZoom(Boolean(data.canAccessZoom));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [monthKey, typeFilter, compact]);

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const displayItems = compact ? schedules.slice(0, 3) : schedules;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            <Calendar className="w-3 h-3" />
            <span>{compact ? "Live & Zoom Announcement" : "Monthly Class Schedule"}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-white">{title}</h2>
        </div>

        {!compact && (
          <div className="flex flex-wrap items-center gap-3">
            {/* Type Tabs */}
            <div className="inline-flex p-1 rounded-xl bg-slate-950 border border-slate-800">
              {[
                { id: "all", label: "ทั้งหมด" },
                { id: "onsite", label: "On-site" },
                { id: "zoom", label: "Zoom (Premium)" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id as any)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    typeFilter === tab.id
                      ? "bg-brand-orange text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Month Switcher */}
            <div className="inline-flex items-center gap-2 px-2 py-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                title="เดือนก่อนหน้า"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-white min-w-[110px] text-center">
                {THAI_MONTHS[month - 1]} {year + 543}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                title="เดือนถัดไป"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-orange" />
          กำลังโหลดตารางเรียนสด...
        </div>
      ) : displayItems.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <Calendar className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-xs text-slate-400">
            {compact
              ? "ยังไม่มีประกาศรอบเรียนสด Zoom ในขณะนี้"
              : `ยังไม่มีตารางเรียนสดสำหรับเดือน${THAI_MONTHS[month - 1]} ${year + 543}`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayItems.map((s) => {
            const startDate = new Date(s.starts_at);
            const endDate = s.ends_at ? new Date(s.ends_at) : null;
            const isZoom = s.session_type === "zoom";

            return (
              <div
                key={s.id}
                className={`rounded-2xl p-4 sm:p-5 border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isZoom
                    ? "bg-indigo-950/25 border-indigo-500/30"
                    : "bg-slate-950/70 border-slate-800"
                }`}
              >
                <div className="flex items-start gap-4">
                  {/* Date badge */}
                  <div
                    className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center shrink-0 border ${
                      isZoom
                        ? "bg-indigo-500/15 border-indigo-500/30 text-indigo-300"
                        : "bg-brand-emerald/15 border-brand-emerald/30 text-brand-emerald"
                    }`}
                  >
                    <span className="text-lg font-black leading-none">{startDate.getDate()}</span>
                    <span className="text-[10px] font-bold mt-0.5">
                      {THAI_MONTHS[startDate.getMonth()].slice(0, 4)}
                    </span>
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {isZoom ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          <Video className="w-3 h-3" />
                          ZOOM LIVE • PREMIUM
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30">
                          <MapPin className="w-3 h-3" />
                          ON-SITE
                        </span>
                      )}

                      <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {startDate.toLocaleTimeString("th-TH", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {endDate
                          ? ` – ${endDate.toLocaleTimeString("th-TH", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })} น.`
                          : " น."}
                      </span>

                      {s.max_seats && (
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          รับ {s.max_seats} ท่าน
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-white">{s.title}</h3>
                    {s.description && (
                      <p className="text-xs text-slate-400 leading-relaxed">{s.description}</p>
                    )}
                    <div className="text-[11px] text-slate-400">
                      ผู้สอน: <span className="text-slate-200">{s.instructor}</span>
                      {s.location && (
                        <>
                          {" "}
                          • สถานที่: <span className="text-slate-200">{s.location}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Right */}
                <div className="shrink-0">
                  {isZoom ? (
                    canAccessZoom && s.zoom_url ? (
                      <div className="flex flex-col sm:items-end gap-2">
                        <a
                          href={s.zoom_url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 inline-flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/20"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>เข้าห้อง Zoom</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        {(s.zoom_meeting_id || s.zoom_passcode) && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                s.id,
                                `ID: ${s.zoom_meeting_id || "-"} / Passcode: ${s.zoom_passcode || "-"}`
                              )
                            }
                            className="text-[11px] font-mono text-indigo-300 hover:text-white inline-flex items-center gap-1"
                          >
                            {copiedId === s.id ? (
                              <>
                                <Check className="w-3 h-3 text-brand-emerald" />
                                <span>คัดลอกแล้ว</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>
                                  ID: {s.zoom_meeting_id || "-"} • Pass: {s.zoom_passcode || "-"}
                                </span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    ) : (
                      <Link
                        href="/pricing"
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-brand-orange hover:bg-brand-orange-hover inline-flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>อัปเกรด Premium เพื่อรับลิงก์ Zoom</span>
                      </Link>
                    )
                  ) : (
                    <a
                      href="https://line.me"
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-brand-emerald hover:bg-emerald-400 inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>สอบถาม / จองรอบเรียน</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {compact && (
        <div className="pt-2 border-t border-slate-800 text-right">
          <Link
            href="/training#monthly-schedule"
            className="text-xs font-bold text-indigo-300 hover:text-white underline decoration-dotted"
          >
            ดูตารางเรียนสดประจำเดือนทั้งหมด →
          </Link>
        </div>
      )}
    </div>
  );
}
