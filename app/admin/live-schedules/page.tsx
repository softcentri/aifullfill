"use client";

import React, { useState, useEffect } from "react";
import {
  Calendar,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  Video,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Eye,
  EyeOff,
  ExternalLink,
} from "lucide-react";

interface LiveScheduleItem {
  id: string;
  title: string;
  description: string;
  session_type: "zoom" | "onsite";
  required_tier: "standard" | "premium";
  instructor: string;
  starts_at: string;
  ends_at: string | null;
  location: string;
  zoom_url: string | null;
  zoom_meeting_id: string | null;
  zoom_passcode: string | null;
  max_seats: number | null;
  is_published: boolean;
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatThaiPreview(localVal: string): string {
  if (!localVal) return "";
  const d = new Date(localVal);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminLiveSchedulesPage() {
  const [schedules, setSchedules] = useState<LiveScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<"all" | "zoom" | "onsite">("all");
  const [monthFilter, setMonthFilter] = useState("");
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LiveScheduleItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    session_type: "zoom" as "zoom" | "onsite",
    required_tier: "premium" as "standard" | "premium",
    instructor: "อาจารย์อั๋น (AIEbookAcademy)",
    starts_at: "",
    ends_at: "",
    location: "",
    zoom_url: "",
    zoom_meeting_id: "",
    zoom_passcode: "",
    max_seats: "",
    is_published: true,
  });

  const showAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4500);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/live-schedules");
      if (res.ok) {
        const d = await res.json();
        setSchedules(d.schedules || []);
      }
    } catch (err) {
      console.error(err);
      showAlert("error", "ไม่สามารถดึงข้อมูลตารางเรียนสดได้");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenCreate = (presetType: "zoom" | "onsite") => {
    setEditing(null);
    setForm({
      title: "",
      description: "",
      session_type: presetType,
      required_tier: "premium",
      instructor: "อาจารย์อั๋น (AIEbookAcademy)",
      starts_at: "",
      ends_at: "",
      location: presetType === "zoom" ? "Zoom Online (Premium Member)" : "กรุงเทพฯ (On-site)",
      zoom_url: "",
      zoom_meeting_id: "",
      zoom_passcode: "",
      max_seats: presetType === "onsite" ? "20" : "",
      is_published: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (item: LiveScheduleItem) => {
    setEditing(item);
    setForm({
      title: item.title,
      description: item.description || "",
      session_type: item.session_type,
      required_tier: item.required_tier || "premium",
      instructor: item.instructor || "",
      starts_at: toDatetimeLocal(item.starts_at),
      ends_at: toDatetimeLocal(item.ends_at),
      location: item.location || "",
      zoom_url: item.zoom_url || "",
      zoom_meeting_id: item.zoom_meeting_id || "",
      zoom_passcode: item.zoom_passcode || "",
      max_seats: item.max_seats !== null ? String(item.max_seats) : "",
      is_published: item.is_published,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const method = editing ? "PATCH" : "POST";
      const payload = editing ? { id: editing.id, ...form } : form;
      const res = await fetch("/api/admin/live-schedules", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        setModalOpen(false);
        fetchData();
      } else {
        showAlert("error", data.error || "บันทึกไม่สำเร็จ");
      }
    } catch {
      showAlert("error", "เกิดข้อผิดพลาดในการบันทึก");
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePublished = async (item: LiveScheduleItem) => {
    try {
      const res = await fetch("/api/admin/live-schedules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, is_published: !item.is_published }),
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        fetchData();
      }
    } catch {
      showAlert("error", "เกิดข้อผิดพลาด");
    }
  };

  const handleDelete = async (item: LiveScheduleItem) => {
    if (!confirm(`ยืนยันการลบ "${item.title}"?`)) return;
    try {
      const res = await fetch(`/api/admin/live-schedules?id=${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        fetchData();
      }
    } catch {
      showAlert("error", "ลบไม่สำเร็จ");
    }
  };

  const filtered = schedules.filter((s) => {
    if (typeFilter !== "all" && s.session_type !== typeFilter) return false;
    if (monthFilter) {
      const d = new Date(s.starts_at);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (ym !== monthFilter) return false;
    }
    return true;
  });

  const zoomCount = schedules.filter((s) => s.session_type === "zoom").length;
  const onsiteCount = schedules.filter((s) => s.session_type === "onsite").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            Zoom (Premium+) & On-site Schedule
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
            ตารางเรียนสด & ประกาศ Zoom
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            ลิงก์ Zoom จะแสดงเฉพาะสมาชิก <strong>Premium</strong> ขึ้นไปเท่านั้น (ใน Dashboard & /training) ส่วนตาราง On-site ประจำเดือนเปิดให้ทุกคนดูได้
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleOpenCreate("zoom")}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Video className="w-4 h-4" />
            <span>+ ประกาศ Zoom</span>
          </button>
          <button
            onClick={() => handleOpenCreate("onsite")}
            className="px-3.5 py-2 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>+ รอบ On-site</span>
          </button>
          <button
            onClick={fetchData}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {alert && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-xs font-bold ${
            alert.type === "success"
              ? "bg-brand-emerald/15 border-brand-emerald/40 text-brand-emerald"
              : "bg-rose-500/15 border-rose-500/40 text-rose-400"
          }`}
        >
          {alert.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{alert.message}</span>
        </div>
      )}

      {/* Summary + Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: `ทั้งหมด (${schedules.length})` },
            { id: "zoom", label: `Zoom Premium (${zoomCount})` },
            { id: "onsite", label: `On-site (${onsiteCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                typeFilter === tab.id
                  ? "bg-brand-orange text-white"
                  : "bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white [color-scheme:dark]"
          />
          {monthFilter && (
            <button
              onClick={() => setMonthFilter("")}
              className="text-xs text-slate-400 hover:text-white px-2"
            >
              ล้าง
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">วันที่ - เวลา</th>
                <th className="py-3.5 px-4">หัวข้อคลาส</th>
                <th className="py-3.5 px-4">ประเภท</th>
                <th className="py-3.5 px-4">สถานที่ / ลิงก์ Zoom</th>
                <th className="py-3.5 px-4 text-center">สถานะ</th>
                <th className="py-3.5 px-4 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {loading && schedules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-orange" />
                    กำลังโหลดตารางเรียนสด...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    ยังไม่มีรายการตารางเรียนสด กดปุ่ม &ldquo;+ ประกาศ Zoom&rdquo; หรือ &ldquo;+ รอบ On-site&rdquo; ด้านบน
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-slate-200">
                      <div>
                        {new Date(s.starts_at).toLocaleDateString("th-TH", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(s.starts_at).toLocaleTimeString("th-TH", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {s.ends_at
                          ? ` – ${new Date(s.ends_at).toLocaleTimeString("th-TH", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}`
                          : ""}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white">{s.title}</div>
                      <div className="text-[11px] text-slate-400">{s.instructor}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      {s.session_type === "zoom" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                          <Video className="w-3 h-3" />
                          Zoom (Premium)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30">
                          <MapPin className="w-3 h-3" />
                          On-site {s.max_seats ? `(${s.max_seats} ที่)` : ""}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-[11px] text-slate-300 max-w-[240px]">
                      {s.location && <div className="truncate">{s.location}</div>}
                      {s.zoom_url && (
                        <a
                          href={s.zoom_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-300 hover:underline inline-flex items-center gap-1 font-mono truncate max-w-[220px]"
                        >
                          <span className="truncate">{s.zoom_url}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      )}
                      {s.zoom_passcode && (
                        <div className="text-[10px] text-slate-400 font-mono">
                          ID: {s.zoom_meeting_id || "-"} • Pass: {s.zoom_passcode}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleTogglePublished(s)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          s.is_published
                            ? "bg-brand-emerald/15 text-brand-emerald border-brand-emerald/30"
                            : "bg-slate-800 text-slate-400 border-slate-700"
                        }`}
                      >
                        {s.is_published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{s.is_published ? "เผยแพร่" : "ซ่อน"}</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(s)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>
                        <button
                          onClick={() => handleDelete(s)}
                          className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20"
                          title="ลบ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-brand-orange" />
                <h3 className="text-base font-bold text-white">
                  {editing
                    ? "แก้ไขตารางเรียนสด / Zoom"
                    : form.session_type === "zoom"
                    ? "เพิ่มประกาศ Zoom (สำหรับ Premium+)"
                    : "เพิ่มรอบเรียนสด On-site"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">ประเภทคลาส *</label>
                  <select
                    value={form.session_type}
                    onChange={(e) =>
                      setForm({ ...form, session_type: e.target.value as "zoom" | "onsite" })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value="zoom">Zoom Live (เฉพาะ Premium+)</option>
                    <option value="onsite">เรียนสด On-site (แสดงตารางประจำเดือน)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">ผู้สอน</label>
                  <input
                    type="text"
                    value={form.instructor}
                    onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">หัวข้อคลาส / ชื่อประกาศ *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="เช่น Workshop Vibe Coding สร้างเว็บขายของจริง"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">รายละเอียดเพิ่มเติม</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="สิ่งที่ควรเตรียม, หัวข้อที่จะสอน..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">วัน-เวลาเริ่ม (ค.ศ.) *</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.starts_at}
                    onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                    onClick={(e) => (e.currentTarget as any).showPicker?.()}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white [color-scheme:dark] cursor-pointer"
                  />
                  {form.starts_at && (
                    <div className="text-[10px] text-brand-emerald mt-1">
                      ตรงกับ: {formatThaiPreview(form.starts_at)} น.
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">วัน-เวลาจบ (ค.ศ.)</label>
                  <input
                    type="datetime-local"
                    value={form.ends_at}
                    onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
                    onClick={(e) => (e.currentTarget as any).showPicker?.()}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white [color-scheme:dark] cursor-pointer"
                  />
                  {form.ends_at && (
                    <div className="text-[10px] text-brand-emerald mt-1">
                      ตรงกับ: {formatThaiPreview(form.ends_at)} น.
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-300 font-bold mb-1">สถานที่ / ห้องเรียน</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="เช่น ห้องอบรม กทม. / Zoom Online"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">จำนวนรับ (ที่นั่ง)</label>
                  <input
                    type="number"
                    min={1}
                    value={form.max_seats}
                    onChange={(e) => setForm({ ...form, max_seats: e.target.value })}
                    placeholder="ไม่จำกัด"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
              </div>

              {form.session_type === "zoom" && (
                <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-2xl p-3.5 space-y-2.5">
                  <div className="text-indigo-300 font-bold">
                    ข้อมูลห้อง Zoom (ซ่อนอัตโนมัติสำหรับผู้ที่ไม่ใช่ Premium)
                  </div>
                  <input
                    type="url"
                    value={form.zoom_url}
                    onChange={(e) => setForm({ ...form, zoom_url: e.target.value })}
                    placeholder="ลิงก์ Zoom เช่น https://zoom.us/j/..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={form.zoom_meeting_id}
                      onChange={(e) => setForm({ ...form, zoom_meeting_id: e.target.value })}
                      placeholder="Meeting ID"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                    />
                    <input
                      type="text"
                      value={form.zoom_passcode}
                      onChange={(e) => setForm({ ...form, zoom_passcode: e.target.value })}
                      placeholder="Passcode"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>บันทึกข้อมูล</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
