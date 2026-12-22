"use client";

import React, { useState, useEffect } from "react";
import {
  Package,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Sparkles,
  BookOpen,
  Laptop,
  Wrench,
  Calendar,
  Clock,
  Infinity as InfinityIcon,
  Search,
  X,
  Star,
  Power,
  AlertCircle,
} from "lucide-react";

interface CourseItem {
  id: string;
  title: string;
  slug: string;
  content_type: string;
  required_tier: "standard" | "premium";
  is_published: boolean;
}

interface AppItem {
  id: string;
  slug: string;
  name: string;
  app_type: string;
  category: string;
  required_tier: "standard" | "premium";
  is_active: boolean;
}

interface PackageItem {
  id: string;
  slug: string;
  name: string;
  badge: string;
  description: string;
  price: number;
  period_label: string;
  tier: "standard" | "premium";
  interval: "monthly" | "yearly" | "lifetime";
  duration_type: "duration" | "fixed_date" | "lifetime";
  duration_days: number | null;
  fixed_expires_at: string | null;
  features: string[];
  include_all_courses: boolean;
  include_all_apps: boolean;
  extra_tools: string[];
  max_devices: number;
  affiliate_commission_pct: number;
  is_popular: boolean;
  is_active: boolean;
  order_number: number;
  course_ids: string[];
  app_ids: string[];
}

const PRESET_EXTRA_TOOLS = [
  { key: "mcp_server", label: "MCP Server & API Key" },
  { key: "source_code_all", label: "คลังซอร์สโค้ดโปรเจกต์ทั้งหมด" },
  { key: "ai_gems_basic", label: "AI Tools & Gems พื้นฐาน" },
  { key: "ai_gems_pro", label: "AI Tools & Gems ระดับโปร" },
  { key: "prompt_library", label: "คลัง Prompt & ไฟล์แนบ" },
  { key: "future_tools", label: "เครื่องมือและคอร์สใหม่ในอนาคต" },
  { key: "vip_community", label: "กลุ่ม VIP Community" },
  { key: "priority_support", label: "Priority Support" },
];

const EMPTY_FORM = {
  slug: "",
  name: "",
  badge: "",
  description: "",
  price: 599,
  period_label: "/ เดือน",
  tier: "standard" as "standard" | "premium",
  interval: "monthly" as "monthly" | "yearly" | "lifetime",
  duration_type: "duration" as "duration" | "fixed_date" | "lifetime",
  duration_days: 30,
  fixed_expires_at: "",
  featuresText: "",
  include_all_courses: false,
  include_all_apps: false,
  extra_tools: [] as string[],
  max_devices: 1,
  affiliate_commission_pct: 10,
  is_popular: false,
  is_active: true,
  order_number: 1,
  course_ids: [] as string[],
  app_ids: [] as string[],
};

export default function AdminPackagesPage() {
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [apps, setApps] = useState<AppItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [customToolInput, setCustomToolInput] = useState("");
  const [courseSearch, setCourseSearch] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/packages");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "โหลดข้อมูลไม่สำเร็จ");
      setPackages(data.packages || []);
      setCourses(data.courses || []);
      setApps(data.apps || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      order_number: packages.length + 1,
    });
    setCustomToolInput("");
    setCourseSearch("");
    setIsModalOpen(true);
  };

  const openEditModal = (pkg: PackageItem) => {
    setEditingId(pkg.id);
    const localDateStr = pkg.fixed_expires_at
      ? new Date(pkg.fixed_expires_at).toISOString().slice(0, 16)
      : "";

    setForm({
      slug: pkg.slug,
      name: pkg.name,
      badge: pkg.badge || "",
      description: pkg.description || "",
      price: Number(pkg.price) || 0,
      period_label: pkg.period_label || "/ เดือน",
      tier: pkg.tier || "standard",
      interval: pkg.interval || "monthly",
      duration_type: pkg.duration_type || "duration",
      duration_days: pkg.duration_days ?? 30,
      fixed_expires_at: localDateStr,
      featuresText: Array.isArray(pkg.features) ? pkg.features.join("\n") : "",
      include_all_courses: Boolean(pkg.include_all_courses),
      include_all_apps: Boolean(pkg.include_all_apps),
      extra_tools: Array.isArray(pkg.extra_tools) ? pkg.extra_tools : [],
      max_devices: pkg.max_devices ?? 1,
      affiliate_commission_pct: pkg.affiliate_commission_pct ?? 10,
      is_popular: Boolean(pkg.is_popular),
      is_active: Boolean(pkg.is_active),
      order_number: pkg.order_number ?? 0,
      course_ids: Array.isArray(pkg.course_ids) ? pkg.course_ids : [],
      app_ids: Array.isArray(pkg.app_ids) ? pkg.app_ids : [],
    });
    setCustomToolInput("");
    setCourseSearch("");
    setIsModalOpen(true);
  };

  const handleToggleActive = async (pkg: PackageItem) => {
    try {
      const res = await fetch("/api/admin/packages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pkg.id, is_active: !pkg.is_active }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPackages((prev) =>
        prev.map((p) => (p.id === pkg.id ? { ...p, is_active: !pkg.is_active } : p))
      );
      showToast(
        !pkg.is_active
          ? `เปิดใช้งานแพ็กเกจ "${pkg.name}" แล้ว`
          : `ปิดการใช้งานแพ็กเกจ "${pkg.name}" แล้ว`
      );
    } catch (err: any) {
      alert(err.message || "ไม่สามารถเปลี่ยนสถานะได้");
    }
  };

  const handleDelete = async (pkg: PackageItem) => {
    if (!confirm(`ต้องการลบแพ็กเกจ "${pkg.name}" ใช่หรือไม่?`)) return;
    try {
      const res = await fetch(`/api/admin/packages?id=${pkg.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPackages((prev) => prev.filter((p) => p.id !== pkg.id));
      showToast(`ลบแพ็กเกจ "${pkg.name}" แล้ว`);
    } catch (err: any) {
      alert(err.message || "ไม่สามารถลบแพ็กเกจได้");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const features = form.featuresText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const payload = {
        ...(editingId ? { id: editingId } : {}),
        slug: form.slug.trim(),
        name: form.name.trim(),
        badge: form.badge.trim(),
        description: form.description.trim(),
        price: Number(form.price) || 0,
        period_label: form.period_label.trim(),
        tier: form.tier,
        interval: form.interval,
        duration_type: form.duration_type,
        duration_days:
          form.duration_type === "duration" ? Number(form.duration_days) || 30 : null,
        fixed_expires_at:
          form.duration_type === "fixed_date" && form.fixed_expires_at
            ? new Date(form.fixed_expires_at).toISOString()
            : null,
        features,
        include_all_courses: form.include_all_courses,
        include_all_apps: form.include_all_apps,
        extra_tools: form.extra_tools,
        max_devices: Number(form.max_devices) || 1,
        affiliate_commission_pct: Number(form.affiliate_commission_pct) ?? 10,
        is_popular: form.is_popular,
        is_active: form.is_active,
        order_number: Number(form.order_number) || 0,
        course_ids: form.course_ids,
        app_ids: form.app_ids,
      };

      const res = await fetch("/api/admin/packages", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "บันทึกไม่สำเร็จ");

      setIsModalOpen(false);
      showToast(data.message || "บันทึกแพ็กเกจเรียบร้อยแล้ว");
      await fetchData();
    } catch (err: any) {
      alert(err.message || "เกิดข้อผิดพลาดในการบันทึก");
    } finally {
      setSaving(false);
    }
  };

  const toggleCourse = (courseId: string) => {
    setForm((prev) => ({
      ...prev,
      course_ids: prev.course_ids.includes(courseId)
        ? prev.course_ids.filter((id) => id !== courseId)
        : [...prev.course_ids, courseId],
    }));
  };

  const toggleApp = (appId: string) => {
    setForm((prev) => ({
      ...prev,
      app_ids: prev.app_ids.includes(appId)
        ? prev.app_ids.filter((id) => id !== appId)
        : [...prev.app_ids, appId],
    }));
  };

  const toggleExtraTool = (key: string) => {
    setForm((prev) => ({
      ...prev,
      extra_tools: prev.extra_tools.includes(key)
        ? prev.extra_tools.filter((k) => k !== key)
        : [...prev.extra_tools, key],
    }));
  };

  const addCustomExtraTool = () => {
    const clean = customToolInput.trim();
    if (!clean) return;
    if (!form.extra_tools.includes(clean)) {
      setForm((prev) => ({ ...prev, extra_tools: [...prev.extra_tools, clean] }));
    }
    setCustomToolInput("");
  };

  const formatDurationBadge = (pkg: PackageItem) => {
    if (pkg.duration_type === "lifetime") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold">
          <InfinityIcon className="w-3.5 h-3.5" /> ตลอดชีพ (Lifetime)
        </span>
      );
    }
    if (pkg.duration_type === "fixed_date" && pkg.fixed_expires_at) {
      const d = new Date(pkg.fixed_expires_at).toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 text-[11px] font-bold">
          <Calendar className="w-3.5 h-3.5" /> หมดอายุ {d}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[11px] font-bold">
        <Clock className="w-3.5 h-3.5" /> {pkg.duration_days || 30} วัน
      </span>
    );
  };

  const filteredCourses = courses.filter(
    (c) =>
      c.title.toLowerCase().includes(courseSearch.toLowerCase()) ||
      c.slug.toLowerCase().includes(courseSearch.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 rounded-3xl p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-brand-orange/20 border border-brand-orange/30 flex items-center justify-center text-brand-orange">
              <Package className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              จัดการแพ็กเกจการเรียน (Packages)
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            สร้าง แก้ไข เปิด-ปิดแพ็กเกจ เลือกคอร์สเรียน / App / เครื่องมือเสริม และกำหนดระยะเวลาหรือวันหมดอายุ
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-brand-orange to-amber-500 hover:from-brand-orange-hover hover:to-amber-600 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-brand-orange/20 transition-all shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>สร้างแพ็กเกจใหม่</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">แพ็กเกจทั้งหมด</div>
          <div className="text-2xl font-black text-white mt-1">{packages.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">กำลังเปิดขาย (Active)</div>
          <div className="text-2xl font-black text-brand-emerald mt-1">
            {packages.filter((p) => p.is_active).length}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">คอร์สเรียนในระบบ</div>
          <div className="text-2xl font-black text-sky-400 mt-1">{courses.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Apps / MCP ในระบบ</div>
          <div className="text-2xl font-black text-amber-400 mt-1">{apps.length}</div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Package Cards List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand-orange" />
          <span className="text-xs">กำลังโหลดรายการแพ็กเกจ...</span>
        </div>
      ) : packages.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-white">ยังไม่มีแพ็กเกจในระบบ</div>
          <p className="text-xs text-slate-400">กดปุ่ม &quot;สร้างแพ็กเกจใหม่&quot; ด้านบนเพื่อเริ่มต้น</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className={`bg-slate-900 rounded-3xl border p-6 flex flex-col justify-between space-y-5 transition-all ${
                pkg.is_active
                  ? pkg.is_popular
                    ? "border-brand-orange/60 shadow-lg shadow-brand-orange/10"
                    : "border-slate-800"
                  : "border-slate-800/60 opacity-60"
              }`}
            >
              <div className="space-y-4">
                {/* Top Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          pkg.tier === "premium"
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            : "bg-slate-800 text-slate-300 border border-slate-700"
                        }`}
                      >
                        {pkg.tier}
                      </span>
                      {pkg.is_popular && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-brand-orange/20 text-brand-orange border border-brand-orange/30 flex items-center gap-1">
                          <Star className="w-3 h-3 fill-current" /> ยอดนิยม
                        </span>
                      )}
                      {!pkg.is_active && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                          ปิดใช้งาน
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-extrabold text-white">{pkg.name}</h2>
                    <div className="text-[11px] font-mono text-slate-500">slug: {pkg.slug}</div>
                  </div>

                  {/* Quick Toggle Active */}
                  <button
                    onClick={() => handleToggleActive(pkg)}
                    title={pkg.is_active ? "คลิกเพื่อปิดแพ็กเกจ" : "คลิกเพื่อเปิดแพ็กเกจ"}
                    className={`p-2 rounded-xl border transition-all ${
                      pkg.is_active
                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                        : "bg-slate-800 border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    <Power className="w-4 h-4" />
                  </button>
                </div>

                {/* Price & Duration */}
                <div className="flex items-baseline justify-between gap-2 bg-slate-950/70 rounded-2xl p-4 border border-slate-800/80">
                  <div>
                    <span className="text-2xl font-black text-white">
                      ฿{Number(pkg.price).toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-400 ml-1">{pkg.period_label}</span>
                  </div>
                  {formatDurationBadge(pkg)}
                </div>

                {pkg.description && (
                  <p className="text-xs text-slate-400 leading-relaxed">{pkg.description}</p>
                )}

                {/* Included Entitlements Summary */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between bg-slate-950/50 px-3 py-2 rounded-xl border border-slate-800/60">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-sky-400" /> คอร์สเรียน:
                    </span>
                    <span className="font-bold text-white">
                      {pkg.include_all_courses
                        ? "เข้าเรียนได้ทุกคอร์ส"
                        : `${pkg.course_ids?.length || 0} คอร์สที่เลือก`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-slate-950/50 px-3 py-2 rounded-xl border border-slate-800/60">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Laptop className="w-3.5 h-3.5 text-amber-400" /> App / ซอฟต์แวร์:
                    </span>
                    <span className="font-bold text-white">
                      {pkg.include_all_apps
                        ? "ใช้งานได้ทุก App"
                        : `${pkg.app_ids?.length || 0} App ที่เลือก`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-slate-950/50 px-3 py-2 rounded-xl border border-slate-800/60">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-emerald-400" /> เครื่องมือเสริม / สิทธิ์:
                    </span>
                    <span className="font-bold text-white">
                      {pkg.extra_tools?.length || 0} รายการ • {pkg.max_devices} เครื่อง • Aff {pkg.affiliate_commission_pct}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
                <button
                  onClick={() => openEditModal(pkg)}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>แก้ไขแพ็กเกจ</span>
                </button>
                <button
                  onClick={() => handleDelete(pkg)}
                  className="py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 text-xs font-bold flex items-center justify-center transition-all"
                  title="ลบแพ็กเกจ"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl my-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-brand-orange" />
                <h2 className="text-lg font-extrabold text-white">
                  {editingId ? "แก้ไขแพ็กเกจการเรียน" : "สร้างแพ็กเกจการเรียนใหม่"}
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
              {/* Section 1: Basic Info */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-orange">
                  1. ข้อมูลพื้นฐานแพ็กเกจ
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      ชื่อแพ็กเกจ *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          name: val,
                          slug:
                            !editingId && !prev.slug
                              ? val
                                  .toLowerCase()
                                  .replace(/[^a-z0-9-_]/g, "-")
                                  .replace(/-+/g, "-")
                              : prev.slug,
                        }));
                      }}
                      placeholder="เช่น Pro 90 Days, Starter Pack"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      รหัส Slug (ภาษาอังกฤษ ไม่มีเว้นวรรค) *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.slug}
                      onChange={(e) => setForm({ ...form, slug: e.target.value })}
                      placeholder="เช่น pro-90days"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:border-brand-orange outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      ป้ายกำกับ (Badge)
                    </label>
                    <input
                      type="text"
                      value={form.badge}
                      onChange={(e) => setForm({ ...form, badge: e.target.value })}
                      placeholder="เช่น ★ คุ้มที่สุด, แนะนำสำหรับมือใหม่"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      ลำดับการแสดงผล
                    </label>
                    <input
                      type="number"
                      value={form.order_number}
                      onChange={(e) =>
                        setForm({ ...form, order_number: Number(e.target.value) })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    คำอธิบายสั้นๆ
                  </label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="เหมาะสำหรับ..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                  />
                </div>
              </div>

              {/* Section 2: Pricing & Duration */}
              <div className="space-y-4 pt-4 border-t border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-orange">
                  2. ราคา ระยะเวลา และวันหมดอายุ
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      ราคา (บาท) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      ข้อความต่อท้ายราคา
                    </label>
                    <input
                      type="text"
                      value={form.period_label}
                      onChange={(e) => setForm({ ...form, period_label: e.target.value })}
                      placeholder="/ เดือน, / ปี, ครั้งเดียว"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      ระดับสิทธิ์พื้นฐาน (Tier)
                    </label>
                    <select
                      value={form.tier}
                      onChange={(e) => {
                        const nextTier = e.target.value as "standard" | "premium";
                        const resetLifetime = nextTier === "standard" && form.duration_type === "lifetime";
                        setForm({
                          ...form,
                          tier: nextTier,
                          duration_type: resetLifetime ? "duration" : form.duration_type,
                          duration_days: resetLifetime ? 30 : form.duration_days,
                          interval: resetLifetime ? "monthly" : form.interval,
                          period_label: resetLifetime ? "/ เดือน" : form.period_label,
                        });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                    >
                      <option value="standard">Basic (Standard)</option>
                      <option value="premium">Premium (Buffet VIP)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      รูปแบบวันหมดอายุ *
                    </label>
                    <select
                      value={form.duration_type}
                      onChange={(e) => {
                        const dt = e.target.value as "duration" | "fixed_date" | "lifetime";
                        setForm({
                          ...form,
                          duration_type: dt,
                          interval:
                            dt === "lifetime"
                              ? "lifetime"
                              : form.duration_days >= 360
                              ? "yearly"
                              : "monthly",
                          period_label:
                            dt === "lifetime" ? "ตลอดชีพ" : form.period_label,
                        });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                    >
                      <option value="duration">นับจำนวนวันหลังสมัคร (Duration)</option>
                      <option value="fixed_date">กำหนดวันหมดอายุตายตัว (Fixed Date)</option>
                      <option value="lifetime" disabled={form.tier === "standard"}>
                        ตลอดชีพ (Lifetime - เฉพาะ Premium)
                      </option>
                    </select>
                  </div>

                  {form.duration_type === "duration" && (
                    <div className="sm:col-span-2 space-y-2">
                      <label className="block text-xs font-bold text-slate-300">
                        จำนวนวันใช้งาน (วัน) * — เลือกเร็วหรือกรอกเองได้
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          required
                          value={form.duration_days}
                          onChange={(e) => {
                            const days = Number(e.target.value);
                            setForm({
                              ...form,
                              duration_days: days,
                              interval: days >= 360 ? "yearly" : "monthly",
                            });
                          }}
                          className="w-28 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:border-brand-orange outline-none"
                        />
                        {[
                          { label: "1 เดือน (30 วัน)", days: 30, period: "/ เดือน", interval: "monthly" as const },
                          { label: "3 เดือน (90 วัน)", days: 90, period: "/ 3 เดือน", interval: "monthly" as const },
                          { label: "6 เดือน (180 วัน)", days: 180, period: "/ 6 เดือน", interval: "monthly" as const },
                          { label: "1 ปี (365 วัน)", days: 365, period: "/ ปี", interval: "yearly" as const },
                        ].map((preset) => (
                          <button
                            key={preset.days}
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                duration_days: preset.days,
                                period_label: preset.period,
                                interval: preset.interval,
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                              form.duration_days === preset.days
                                ? "bg-brand-orange/20 text-brand-orange border-brand-orange/40"
                                : "bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700"
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {form.duration_type === "fixed_date" && (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        วัน-เวลาหมดอายุแพ็กเกจ *
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={form.fixed_expires_at}
                        onChange={(e) =>
                          setForm({ ...form, fixed_expires_at: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      โควตาเครื่อง (Max Devices) & Affiliate %
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        value={form.max_devices}
                        onChange={(e) =>
                          setForm({ ...form, max_devices: Number(e.target.value) })
                        }
                        placeholder="เครื่อง"
                        title="จำนวนเครื่องสูงสุด"
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={form.affiliate_commission_pct}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            affiliate_commission_pct: Number(e.target.value),
                          })
                        }
                        placeholder="Aff %"
                        title="ค่าคอมมิชชั่น Affiliate (%)"
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      className="rounded border-slate-700 bg-slate-950 text-brand-orange"
                    />
                    <span>เปิดใช้งานแพ็กเกจนี้ (แสดงบนหน้าขาย)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_popular}
                      onChange={(e) => setForm({ ...form, is_popular: e.target.checked })}
                      className="rounded border-slate-700 bg-slate-950 text-brand-orange"
                    />
                    <span>เน้นเป็นแพ็กเกจยอดนิยม (Popular Highlight)</span>
                  </label>
                </div>
              </div>

              {/* Section 3: Select Courses */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" /> 3. เลือกคอร์สเรียนในแพ็กเกจ
                  </h3>
                  <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                    <input
                      type="checkbox"
                      checked={form.include_all_courses}
                      onChange={(e) =>
                        setForm({ ...form, include_all_courses: e.target.checked })
                      }
                    />
                    <span>รวมทุกคอร์สในระบบ (ทั้งปัจจุบันและอนาคต)</span>
                  </label>
                </div>

                {!form.include_all_courses && (
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={courseSearch}
                          onChange={(e) => setCourseSearch(e.target.value)}
                          placeholder="ค้นหาคอร์สเรียน..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, course_ids: courses.map((c) => c.id) })
                        }
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200"
                      >
                        เลือกทั้งหมด
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, course_ids: [] })}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-400"
                      >
                        ล้าง
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                      {filteredCourses.map((course) => {
                        const checked = form.course_ids.includes(course.id);
                        return (
                          <label
                            key={course.id}
                            className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all text-xs ${
                              checked
                                ? "bg-sky-500/10 border-sky-500/40 text-white"
                                : "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCourse(course.id)}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold truncate">{course.title}</div>
                              <div className="text-[10px] text-slate-500">
                                {course.required_tier.toUpperCase()} • {course.content_type}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Section 4: Select Apps & Extra/Future Tools */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Laptop className="w-4 h-4" /> 4. เลือก App และเครื่องมืออื่นๆ (รวมถึงในอนาคต)
                  </h3>
                  <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                    <input
                      type="checkbox"
                      checked={form.include_all_apps}
                      onChange={(e) =>
                        setForm({ ...form, include_all_apps: e.target.checked })
                      }
                    />
                    <span>รวมทุก App ในระบบ (ทั้งปัจจุบันและอนาคต)</span>
                  </label>
                </div>

                {!form.include_all_apps && (
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {apps.length === 0 ? (
                      <div className="text-xs text-slate-500 col-span-2">
                        ยังไม่มีรายการ App ในระบบ
                      </div>
                    ) : (
                      apps.map((app) => {
                        const checked = form.app_ids.includes(app.id);
                        return (
                          <label
                            key={app.id}
                            className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all text-xs ${
                              checked
                                ? "bg-amber-500/10 border-amber-500/40 text-white"
                                : "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleApp(app.id)}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold truncate">{app.name}</div>
                              <div className="text-[10px] text-slate-500">
                                {app.app_type} • {app.category}
                              </div>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                )}

                {/* Extra / Future Tools */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-emerald-400" />
                    <span>เครื่องมืออื่นๆ / สิทธิ์พิเศษ (เพิ่มเองสำหรับฟีเจอร์ในอนาคตได้)</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_EXTRA_TOOLS.map((tool) => {
                      const active = form.extra_tools.includes(tool.key);
                      return (
                        <button
                          key={tool.key}
                          type="button"
                          onClick={() => toggleExtraTool(tool.key)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all ${
                            active
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                              : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {tool.label}
                        </button>
                      );
                    })}
                    {form.extra_tools
                      .filter((k) => !PRESET_EXTRA_TOOLS.some((p) => p.key === k))
                      .map((customKey) => (
                        <button
                          key={customKey}
                          type="button"
                          onClick={() => toggleExtraTool(customKey)}
                          className="px-3 py-1.5 rounded-xl text-[11px] font-semibold border bg-purple-500/15 border-purple-500/40 text-purple-300"
                        >
                          ✓ {customKey} ×
                        </button>
                      ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customToolInput}
                      onChange={(e) => setCustomToolInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustomExtraTool();
                        }
                      }}
                      placeholder="พิมพ์ชื่อเครื่องมือหรือสิทธิ์ในอนาคต เช่น video_ai_credits, n8n_templates"
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={addCustomExtraTool}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white"
                    >
                      เพิ่ม
                    </button>
                  </div>
                </div>
              </div>

              {/* Section 5: Marketing Features */}
              <div className="space-y-2 pt-4 border-t border-slate-800">
                <label className="block text-xs font-bold text-slate-300">
                  5. รายการจุดเด่นที่จะแสดงในการ์ดหน้าขาย /pricing และ /checkout (บรรทัดละ 1 ข้อ)
                </label>
                <textarea
                  rows={4}
                  value={form.featuresText}
                  onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
                  placeholder={
                    "เข้าเรียนคอร์สกลุ่ม Standard ไม่จำกัด\nดาวน์โหลดไฟล์แนบและ Prompt ประจำบท\nสิทธิ์ใช้งาน MCP Server (1 เครื่อง)"
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-brand-orange outline-none"
                />
              </div>

              {/* Footer Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-brand-orange to-amber-500 hover:from-brand-orange-hover hover:to-amber-600 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-brand-orange/20 disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingId ? "บันทึกการแก้ไข" : "สร้างแพ็กเกจ"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
