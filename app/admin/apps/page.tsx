"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import {
  Laptop,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Plus,
  Edit3,
  Trash2,
  Power,
  Globe,
  Layers,
  X,
  Loader2,
  Terminal,
  Upload,
  Image as ImageIcon,
  ExternalLink,
} from "lucide-react";

interface AppDownloadLink {
  os: "Windows" | "macOS" | "Linux" | "Other";
  label: string;
  version: string;
  file_size: string;
  url: string;
}

interface AppCatalogItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  release_notes?: string;
  app_type: "desktop" | "web" | "mcp";
  category: string;
  download_url: string;
  download_links?: AppDownloadLink[];
  required_tier: "standard" | "premium";
  is_active: boolean;
  min_version: string;
  os: string;
  file_size: string;
  badge: string;
  order_number: number;
  price?: number;
  cover_url?: string | null;
  detail_content?: string | null;
  detail_video_url?: string | null;
  detail_images?: string[];
}

interface PackageOption {
  id: string;
  name: string;
  slug: string;
  tier: "standard" | "premium";
  price: number;
  include_all_apps: boolean;
  app_ids: string[];
  is_active: boolean;
}

const DEFAULT_APP_CATEGORIES = [
  { value: "AI Video Studio", label: "🎬 AI Video Studio (สตูดิโอสร้างวิดีโอ/หนังสั้น)" },
  { value: "Video & Media", label: "🎥 Video & Media (ตัดต่อ/แปลงไฟล์/Upscale)" },
  { value: "Audio & Voice", label: "🎙️ Audio & Voice (พากย์เสียง/TTS/ดนตรี)" },
  { value: "Image & Creative", label: "🎨 Image & Creative (เจนภาพ/กราฟิก/ปกคลิป)" },
  { value: "Marketing & E-Commerce", label: "📈 Marketing & E-Commerce (การตลาด/SEO/ร้านค้า)" },
  { value: "Automation", label: "🤖 Automation & Bot (ระบบอัตโนมัติ/ตรวจสลิป)" },
  { value: "Developer", label: "💻 Developer & MCP Agent (เครื่องมือสายโค้ด)" },
];

const DEFAULT_APP_BADGES = [
  { value: "PORTABLE", label: "PORTABLE (รันในเครื่อง .zip)" },
  { value: "APP", label: "APP (แอปมาตรฐาน)" },
  { value: "CLOUD SSO", label: "CLOUD SSO (เว็บแอปเชื่อมสิทธิ์)" },
  { value: "NEW", label: "NEW (มาใหม่)" },
  { value: "HOT", label: "HOT (ยอดนิยม)" },
  { value: "VIP", label: "VIP (พิเศษ)" },
  { value: "FREE", label: "FREE (ใช้งานฟรี)" },
];

export default function AdminAppsPage() {
  const [apps, setApps] = useState<AppCatalogItem[]>([]);
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "web" | "desktop" | "mcp">("all");
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modal เพิ่ม/แก้ไข App ในระบบ
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<AppCatalogItem | null>(null);
  const [appForm, setAppForm] = useState({
    slug: "",
    name: "",
    description: "",
    release_notes: "",
    app_type: "desktop" as "desktop" | "web" | "mcp",
    category: "AI Video Studio",
    download_url: "#",
    download_links: [
      {
        os: "Windows" as "Windows" | "macOS" | "Linux" | "Other",
        label: "Windows 64-bit (Portable .zip)",
        version: "2.1.0",
        file_size: "Portable ZIP",
        url: "",
      },
    ] as AppDownloadLink[],
    required_tier: "standard" as "standard" | "premium",
    is_active: true,
    min_version: "2.1.0",
    os: "Windows / Mac / Linux",
    file_size: "Portable ZIP",
    badge: "PORTABLE",
    order_number: 1,
    price: 0,
    cover_url: "",
    detail_content: "",
    detail_video_url: "",
    detail_images: [] as string[],
  });
  const [isSavingApp, setIsSavingApp] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingDetailImg, setIsUploadingDetailImg] = useState(false);
  const [detailImageInput, setDetailImageInput] = useState("");
  const [customCategories, setCustomCategories] = useState<Array<{ value: string; label: string }>>([]);
  const [addingNewCategory, setAddingNewCategory] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");

  const showAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4500);
  };

  const fetchApps = async () => {
    setLoading(true);
    try {
      const [appsRes, pkgRes] = await Promise.all([
        fetch("/api/admin/apps?all=true"),
        fetch("/api/admin/packages"),
      ]);
      if (appsRes.ok) {
        const data = await appsRes.json();
        setApps(data.apps || []);
      } else {
        showAlert("error", "ไม่สามารถดึงรายการ App ได้");
      }
      if (pkgRes.ok) {
        const pkgData = await pkgRes.json();
        setPackages(pkgData.packages || []);
      }
    } catch (err) {
      console.error(err);
      showAlert("error", "เกิดข้อผิดพลาดในการเชื่อมต่อระบบ App");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApps();
  }, []);

  const handleOpenCreateApp = () => {
    setEditingApp(null);
    setAppForm({
      slug: "",
      name: "",
      description: "",
      release_notes: "",
      app_type: "web",
      category: "AI Video Studio",
      download_url: "",
      download_links: [
        {
          os: "Windows",
          label: "Windows 64-bit (.zip)",
          version: "1.0.0",
          file_size: "Portable ZIP",
          url: "",
        },
      ],
      required_tier: "standard",
      is_active: true,
      min_version: "1.0.0",
      os: "Google Flow (Web)",
      file_size: "Cloud App",
      badge: "APP",
      order_number: apps.length + 1,
      price: 0,
      cover_url: "",
      detail_content: "",
      detail_video_url: "",
      detail_images: [],
    });
    setDetailImageInput("");
    setAppModalOpen(true);
  };

  const handleOpenEditApp = (app: AppCatalogItem) => {
    setEditingApp(app);
    const cleanVer = String(app.min_version || "1.0.0").replace(/^v/i, "");
    const existingLinks =
      Array.isArray(app.download_links) && app.download_links.length > 0
        ? app.download_links.map((dl) => ({
            ...dl,
            version: cleanVer,
          }))
        : app.app_type === "desktop"
        ? [
            {
              os: "Windows" as const,
              label: `${app.os || "Windows"} (${cleanVer})`,
              version: cleanVer,
              file_size: app.file_size || "ZIP",
              url: app.download_url && app.download_url !== "#" ? app.download_url : "",
            },
          ]
        : [];

    setAppForm({
      slug: app.slug,
      name: app.name,
      description: app.description || "",
      release_notes: app.release_notes || "",
      app_type: app.app_type || "desktop",
      category: app.category || "AI Video Studio",
      download_url: app.download_url || "#",
      download_links: existingLinks,
      required_tier: app.required_tier || "standard",
      is_active: app.is_active,
      min_version: cleanVer,
      os: app.os || "Windows / Mac",
      file_size: app.file_size || "-",
      badge: app.badge || "APP",
      order_number: app.order_number || 1,
      price: Number(app.price) || 0,
      cover_url: app.cover_url || "",
      detail_content: app.detail_content || "",
      detail_video_url: app.detail_video_url || "",
      detail_images: Array.isArray(app.detail_images) ? app.detail_images : [],
    });
    setDetailImageInput("");
    setAppModalOpen(true);
  };

  const handleUploadDetailImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showAlert("error", "กรุณาเลือกไฟล์รูปภาพเท่านั้น");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showAlert("error", "ขนาดไฟล์ภาพต้องไม่เกิน 5 MB");
      return;
    }
    setIsUploadingDetailImg(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const safeSlug = (appForm.slug || "app")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-");
      const filePath = `details/${safeSlug}-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("app-covers")
        .upload(filePath, file, { upsert: true });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage.from("app-covers").getPublicUrl(filePath);
      setAppForm((prev) => ({
        ...prev,
        detail_images: [...prev.detail_images, urlData.publicUrl],
      }));
      showAlert("success", "อัปโหลดภาพประกอบรายละเอียดเรียบร้อยแล้ว");
    } catch (err: any) {
      showAlert("error", err.message || "อัปโหลดภาพไม่สำเร็จ");
    } finally {
      setIsUploadingDetailImg(false);
      e.target.value = "";
    }
  };

  const handleUploadAppCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showAlert("error", "กรุณาเลือกไฟล์รูปภาพเท่านั้น (PNG, JPG, WebP)");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showAlert("error", "ขนาดไฟล์ภาพต้องไม่เกิน 5 MB");
      return;
    }

    setIsUploadingCover(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const safeSlug = (appForm.slug || "app")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-");
      const filePath = `${safeSlug}-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("app-covers")
        .upload(filePath, file, { upsert: true });

      if (uploadErr) {
        throw new Error(
          uploadErr.message.includes("Bucket not found")
            ? "ไม่พบ Bucket 'app-covers' กรุณารัน migration_app_price_and_cover.sql ใน Supabase ก่อน (หรือวาง URL รูปภาพแทน)"
            : uploadErr.message
        );
      }

      const { data: urlData } = supabase.storage.from("app-covers").getPublicUrl(filePath);
      setAppForm((prev) => ({ ...prev, cover_url: urlData.publicUrl }));
      showAlert("success", "อัปโหลดภาพปก App (1:1) เรียบร้อยแล้ว");
    } catch (err: any) {
      console.error("Upload cover error:", err);
      showAlert("error", err.message || "อัปโหลดภาพปกไม่สำเร็จ");
    } finally {
      setIsUploadingCover(false);
      e.target.value = "";
    }
  };

  const handleAddDownloadLink = (presetOs: "Windows" | "macOS" | "Linux" | "Other") => {
    const presetLabels: Record<"Windows" | "macOS" | "Linux" | "Other", string> = {
      Windows: "Windows 64-bit (Portable .zip)",
      macOS: "macOS Apple Silicon / Intel (.dmg / .zip)",
      Linux: "Linux x64 (.AppImage / .tar.gz)",
      Other: "เวอร์ชันเพิ่มเติม / คู่มือ",
    };

    const nextLinks: AppDownloadLink[] = [
      ...appForm.download_links,
      {
        os: presetOs,
        label: presetLabels[presetOs],
        version: appForm.min_version || "1.0.0",
        file_size: appForm.file_size || "ZIP",
        url: "",
      },
    ];

    const uniqueOs = Array.from(new Set(nextLinks.map((l) => l.os))).join(" / ");
    setAppForm({
      ...appForm,
      download_links: nextLinks,
      os: uniqueOs || appForm.os,
    });
  };

  const handleUpdateDownloadLink = (
    idx: number,
    field: keyof AppDownloadLink,
    value: string
  ) => {
    const nextLinks = appForm.download_links.map((item, i) =>
      i === idx ? { ...item, [field]: value } : item
    );
    const firstValidUrl = nextLinks.find((l) => l.url && l.url.trim() !== "")?.url;
    const uniqueOs = Array.from(new Set(nextLinks.map((l) => l.os))).join(" / ");
    setAppForm({
      ...appForm,
      download_links: nextLinks,
      download_url: firstValidUrl || appForm.download_url,
      os: uniqueOs || appForm.os,
      min_version: nextLinks[0]?.version || appForm.min_version,
      file_size: nextLinks[0]?.file_size || appForm.file_size,
    });
  };

  const handleRemoveDownloadLink = (idx: number) => {
    const nextLinks = appForm.download_links.filter((_, i) => i !== idx);
    const uniqueOs = Array.from(new Set(nextLinks.map((l) => l.os))).join(" / ");
    setAppForm({
      ...appForm,
      download_links: nextLinks,
      os: uniqueOs || "Windows / Mac",
    });
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingApp(true);
    try {
      const method = editingApp ? "PATCH" : "POST";
      const payload = editingApp ? { id: editingApp.id, ...appForm } : appForm;
      const res = await fetch("/api/admin/apps", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        setAppModalOpen(false);
        fetchApps();
      } else {
        showAlert("error", data.error || "บันทึกข้อมูล App ไม่สำเร็จ");
      }
    } catch (err) {
      showAlert("error", "เกิดข้อผิดพลาดในการบันทึก App");
    } finally {
      setIsSavingApp(false);
    }
  };

  const handleToggleAppActive = async (app: AppCatalogItem) => {
    try {
      const res = await fetch("/api/admin/apps", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id, is_active: !app.is_active }),
      });
      const data = await res.json();
      if (res.ok) {
        showAlert(
          "success",
          !app.is_active
            ? `เปิดให้ใช้งานแอป "${app.name}" เรียบร้อยแล้ว`
            : `ปิดปรับปรุงแอป "${app.name}" ชั่วคราวเรียบร้อยแล้ว`
        );
        fetchApps();
      } else {
        showAlert("error", data.error || "ไม่สามารถเปลี่ยนสถานะ App ได้");
      }
    } catch (err) {
      showAlert("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    }
  };

  const handleDeleteApp = async (app: AppCatalogItem) => {
    if (!confirm(`ยืนยันการลบแอป "${app.name}" (${app.slug}) ออกจากระบบ?`)) return;
    try {
      const res = await fetch(`/api/admin/apps?id=${encodeURIComponent(app.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        fetchApps();
      } else {
        showAlert("error", data.error || "ไม่สามารถลบ App ได้");
      }
    } catch (err) {
      showAlert("error", "เกิดข้อผิดพลาดในการลบ App");
    }
  };

  const filteredApps = apps.filter((app) => {
    if (typeFilter !== "all" && app.app_type !== typeFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      app.name.toLowerCase().includes(q) ||
      app.slug.toLowerCase().includes(q) ||
      (app.category || "").toLowerCase().includes(q)
    );
  });

  const activeCount = apps.filter((a) => a.is_active).length;
  const webCount = apps.filter((a) => a.app_type === "web").length;
  const desktopCount = apps.filter((a) => a.app_type === "desktop").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-orange/20 text-brand-orange border border-brand-orange/30">
              App Catalog Management
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            จัดการรายการ App (App Catalog)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            เพิ่ม/แก้ไข App, ลิงก์ Google Flow, ภาพปก 1:1, ราคาแสดงบนเว็บ และเปิด/ปิดสถานะการใช้งาน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/licenses"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-2 transition-all"
          >
            <KeyRound className="w-4 h-4 text-brand-emerald" />
            <span>ไปหน้าคุมสิทธิ์ & เครื่อง</span>
          </Link>

          <button
            onClick={handleOpenCreateApp}
            className="px-4 py-2 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-brand-orange/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่ม App ใหม่</span>
          </button>

          <button
            onClick={fetchApps}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>รีเฟรช</span>
          </button>
        </div>
      </div>

      {/* Alert */}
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

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">App ทั้งหมด</div>
          <div className="text-2xl font-black text-white mt-1">{apps.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">เปิดใช้งานอยู่</div>
          <div className="text-2xl font-black text-brand-emerald mt-1">{activeCount}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Web / Google Flow</div>
          <div className="text-2xl font-black text-indigo-400 mt-1">{webCount}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Desktop / Portable</div>
          <div className="text-2xl font-black text-teal-400 mt-1">{desktopCount}</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อ App, รหัส slug (toolName) หรือหมวดหมู่..."
            className="w-full text-xs bg-transparent border-none text-white placeholder-slate-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "ทั้งหมด" },
            { id: "web", label: "Web / Google Flow" },
            { id: "desktop", label: "Desktop" },
            { id: "mcp", label: "MCP" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                typeFilter === tab.id
                  ? "bg-brand-orange text-white"
                  : "bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Apps Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">App / ปก 1:1</th>
                <th className="py-3.5 px-4">ประเภท & หมวดหมู่</th>
                <th className="py-3.5 px-4">ราคา / แพ็กเกจ</th>
                <th className="py-3.5 px-4">ลิงก์ & เวอร์ชัน</th>
                <th className="py-3.5 px-4 text-center">สถานะ</th>
                <th className="py-3.5 px-4 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {loading && apps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-orange" />
                    กำลังโหลดรายการ App...
                  </td>
                </tr>
              ) : filteredApps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    ไม่พบรายการ App ที่ตรงตามเงื่อนไข
                  </td>
                </tr>
              ) : (
                filteredApps.map((app) => {
                  const linkCount = Array.isArray(app.download_links)
                    ? app.download_links.filter((l) => l.url && l.url !== "#").length
                    : 0;
                  const hasPrimaryUrl = app.download_url && app.download_url !== "#";

                  return (
                    <tr
                      key={app.id}
                      className={`hover:bg-slate-800/35 transition-colors ${
                        !app.is_active ? "opacity-60" : ""
                      }`}
                    >
                      {/* Col 1: Cover + Name + Slug */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3 min-w-[240px]">
                          {app.cover_url ? (
                            <img
                              src={app.cover_url}
                              alt={app.name}
                              className="w-11 h-11 aspect-square rounded-xl object-cover border border-slate-700 shrink-0 bg-slate-950"
                            />
                          ) : (
                            <div
                              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                                app.app_type === "desktop"
                                  ? "bg-teal-500/15 text-teal-300 border border-teal-500/30"
                                  : app.app_type === "web"
                                  ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                                  : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                              }`}
                            >
                              {app.app_type === "desktop" ? (
                                <Laptop className="w-5 h-5" />
                              ) : app.app_type === "web" ? (
                                <Globe className="w-5 h-5" />
                              ) : (
                                <Terminal className="w-5 h-5" />
                              )}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-white truncate max-w-[200px]">
                                {app.name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30">
                                {app.badge || "APP"}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-brand-orange mt-0.5">
                              {app.slug}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Col 2: Type & Category */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              app.app_type === "web"
                                ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                                : app.app_type === "desktop"
                                ? "bg-teal-500/15 text-teal-300 border border-teal-500/30"
                                : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                            }`}
                          >
                            {app.app_type === "web" ? "Web / Flow" : app.app_type}
                          </span>
                          <div className="text-[11px] text-slate-400">{app.category}</div>
                        </div>
                      </td>

                      {/* Col 3: Price & Packages */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5">
                          <div className="font-mono font-extrabold text-xs text-brand-emerald">
                            {Number(app.price) > 0
                              ? `฿${Number(app.price).toLocaleString()}`
                              : "ฟรีในแพ็กเกจ"}
                          </div>
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {packages
                              .filter(
                                (pkg) =>
                                  pkg.include_all_apps ||
                                  (Array.isArray(pkg.app_ids) && pkg.app_ids.includes(app.id))
                              )
                              .map((pkg) => (
                                <span
                                  key={pkg.id}
                                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-200 border border-slate-700"
                                >
                                  {pkg.name}
                                </span>
                              ))}
                            {packages.filter(
                              (pkg) =>
                                pkg.include_all_apps ||
                                (Array.isArray(pkg.app_ids) && pkg.app_ids.includes(app.id))
                            ).length === 0 && (
                              <span className="text-[10px] uppercase font-bold text-slate-500">
                                Tier: {app.required_tier}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Col 4: Link & Version */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1 max-w-[220px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] text-slate-300">
                              v{app.min_version}
                            </span>
                            {linkCount > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                {linkCount} OS
                              </span>
                            )}
                          </div>
                          {hasPrimaryUrl ? (
                            <a
                              href={app.download_url}
                              target={/^https?:\/\//i.test(app.download_url) ? "_blank" : undefined}
                              rel="noreferrer"
                              className="text-[11px] font-mono text-indigo-300 hover:underline flex items-center gap-1 truncate"
                              title={app.download_url}
                            >
                              <span className="truncate">{app.download_url}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-500 italic">
                              ยังไม่ได้ใส่ลิงก์
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Col 5: Status Toggle */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => handleToggleAppActive(app)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                            app.is_active
                              ? "bg-brand-emerald/15 hover:bg-brand-emerald/25 text-brand-emerald border-brand-emerald/30"
                              : "bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border-rose-500/30"
                          }`}
                          title="คลิกเพื่อสลับสถานะเปิด/ปิด"
                        >
                          <Power className="w-3 h-3" />
                          <span>{app.is_active ? "เปิดใช้งาน" : "ปิดชั่วคราว"}</span>
                        </button>
                      </td>

                      {/* Col 6: Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditApp(app)}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 inline-flex items-center gap-1.5 transition-all"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>แก้ไข</span>
                          </button>
                          <button
                            onClick={() => handleDeleteApp(app)}
                            className="p-1.5 rounded-xl text-xs bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all"
                            title="ลบ App"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: เพิ่ม / แก้ไข App */}
      {appModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-brand-orange" />
                <h3 className="font-bold text-white text-base">
                  {editingApp ? `แก้ไขข้อมูล App: ${editingApp.name}` : "เพิ่ม App ใหม่เข้าระบบ"}
                </h3>
              </div>
              <button
                onClick={() => setAppModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveApp} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    รหัส App (`slug` / `toolName`) *
                  </label>
                  <input
                    type="text"
                    required
                    value={appForm.slug}
                    onChange={(e) => setAppForm({ ...appForm, slug: e.target.value })}
                    placeholder="เช่น flow_cinema_studio"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-brand-orange"
                  />
                  <span className="text-[10px] text-slate-500">
                    ต้องตรงกับ `toolName` ที่ส่งเข้า `/api/v1/mcp/verify`
                  </span>
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">ประเภท App *</label>
                  <select
                    value={appForm.app_type}
                    onChange={(e) =>
                      setAppForm({
                        ...appForm,
                        app_type: e.target.value as "desktop" | "web" | "mcp",
                      })
                    }
                    className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-brand-orange"
                  >
                    <option value="web">เว็บแอปออนไลน์ (Cloud / SSO / Google Flow)</option>
                    <option value="desktop">โปรแกรมรันในเครื่อง (Desktop / Portable)</option>
                    <option value="mcp">MCP Server / AI Agent</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-300 font-bold mb-1">ชื่อแสดงผลบนหน้าเว็บ *</label>
                  <input
                    type="text"
                    required
                    value={appForm.name}
                    onChange={(e) => setAppForm({ ...appForm, name: e.target.value })}
                    placeholder="เช่น AI Cinema Studio (Google Flow)"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label className="block text-brand-emerald font-bold mb-1">
                    เวอร์ชันล่าสุด (`min_version`) *
                  </label>
                  <input
                    type="text"
                    required
                    value={appForm.min_version}
                    onChange={(e) => {
                      const nextVer = e.target.value.replace(/^v/i, "");
                      setAppForm({
                        ...appForm,
                        min_version: nextVer,
                        download_links: appForm.download_links.map((dl) => ({
                          ...dl,
                          version: nextVer,
                        })),
                      });
                    }}
                    placeholder="เช่น 1.0.0"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-brand-emerald/60 rounded-xl text-brand-emerald font-mono font-bold focus:outline-none focus:border-brand-emerald"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">คำอธิบาย</label>
                <textarea
                  rows={2}
                  value={appForm.description}
                  onChange={(e) => setAppForm({ ...appForm, description: e.target.value })}
                  placeholder="รายละเอียดฟีเจอร์และการใช้งาน..."
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-brand-orange"
                />
              </div>

              {appForm.app_type === "desktop" ? (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <label className="block text-slate-200 font-bold">
                        ลิงก์ดาวน์โหลดแยกตาม OS / เวอร์ชัน
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddDownloadLink("Windows")}
                        className="px-2.5 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/30 font-bold text-[10px]"
                      >
                        + Windows
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddDownloadLink("macOS")}
                        className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 font-bold text-[10px]"
                      >
                        + macOS
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddDownloadLink("Linux")}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-bold text-[10px]"
                      >
                        + Linux
                      </button>
                    </div>
                  </div>

                  {appForm.download_links.length === 0 ? (
                    <div className="text-center py-4 text-slate-500 text-[11px]">
                      ยังไม่มีลิงก์แยกตาม OS กดปุ่มด้านบนเพื่อเพิ่มลิงก์
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                      {appForm.download_links.map((dl, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2"
                        >
                          <div className="grid grid-cols-12 gap-2 items-center">
                            <div className="col-span-4">
                              <select
                                value={dl.os}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "os", e.target.value)
                                }
                                className="w-full py-1.5 px-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-[11px] font-bold"
                              >
                                <option value="Windows">Windows</option>
                                <option value="macOS">macOS</option>
                                <option value="Linux">Linux</option>
                                <option value="Other">อื่นๆ</option>
                              </select>
                            </div>
                            <div className="col-span-7">
                              <input
                                type="text"
                                value={dl.label}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "label", e.target.value)
                                }
                                placeholder="ชื่อปุ่ม"
                                className="w-full py-1.5 px-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-[11px]"
                              />
                            </div>
                            <div className="col-span-1 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveDownloadLink(idx)}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-12 gap-2 items-center">
                            <div className="col-span-3">
                              <input
                                type="text"
                                value={dl.version}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "version", e.target.value)
                                }
                                placeholder="1.0.0"
                                className="w-full py-1.5 px-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono text-[11px]"
                              />
                            </div>
                            <div className="col-span-3">
                              <input
                                type="text"
                                value={dl.file_size}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "file_size", e.target.value)
                                }
                                placeholder="85 MB"
                                className="w-full py-1.5 px-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-[11px]"
                              />
                            </div>
                            <div className="col-span-6">
                              <input
                                type="text"
                                value={dl.url}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "url", e.target.value)
                                }
                                placeholder="https://..."
                                className="w-full py-1.5 px-2 bg-slate-950 border border-slate-800 rounded-lg text-brand-emerald font-mono text-[11px]"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    URL เปิดเว็บแอป / Google Flow Link / SSO Endpoint
                  </label>
                  <input
                    type="text"
                    value={appForm.download_url}
                    onChange={(e) => setAppForm({ ...appForm, download_url: e.target.value })}
                    placeholder="เช่น https://flow.google.com/project/... หรือ /api/tools/moviestudio-sso"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-brand-orange"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    รองรับลิงก์ App จาก Google Flow (https://flow.google.com/...) โดยระบบจะเปิดในแท็บใหม่ให้อัตโนมัติ
                  </span>
                </div>
              )}

              {/* อัปโหลดปก App (1:1) และ ราคาแสดงผลบนเว็บ สำหรับ App ทุกตัวทุกแบบ */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5">
                <div className="sm:col-span-2 space-y-2">
                  <label className="block text-slate-200 font-bold">
                    ปก App (ขนาดแนะนำ 1:1)
                  </label>
                  <div className="flex items-start gap-3">
                    <div className="w-20 h-20 aspect-square rounded-xl border border-slate-700 bg-slate-900 overflow-hidden flex items-center justify-center shrink-0">
                      {appForm.cover_url ? (
                        <img
                          src={appForm.cover_url}
                          alt="App Cover 1:1"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-slate-600" />
                      )}
                    </div>

                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="cursor-pointer px-3 py-1.5 rounded-xl bg-brand-orange/15 hover:bg-brand-orange/25 text-brand-orange border border-brand-orange/30 font-bold text-[11px] inline-flex items-center gap-1.5 transition-all">
                          {isUploadingCover ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>{isUploadingCover ? "กำลังอัปโหลด..." : "อัปโหลดรูปปก 1:1"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="hidden"
                            disabled={isUploadingCover}
                            onChange={handleUploadAppCover}
                          />
                        </label>

                        {appForm.cover_url && (
                          <button
                            type="button"
                            onClick={() => setAppForm({ ...appForm, cover_url: "" })}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 font-bold text-[11px]"
                          >
                            ลบรูปปก
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        value={appForm.cover_url}
                        onChange={(e) => setAppForm({ ...appForm, cover_url: e.target.value })}
                        placeholder="หรือวาง URL รูปปก 1:1 (https://...)"
                        className="w-full py-1.5 px-2.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-200 font-mono text-[11px] focus:outline-none focus:border-brand-orange"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-200 font-bold mb-1">
                    ราคาแสดงบนเว็บ (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={appForm.price}
                    onChange={(e) =>
                      setAppForm({
                        ...appForm,
                        price: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    placeholder="0"
                    className="w-full py-2.5 px-3 bg-slate-900 border border-slate-800 rounded-xl text-brand-emerald font-mono font-bold text-sm focus:outline-none focus:border-brand-emerald"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block leading-relaxed">
                    ใส่ 0 = ฟรีในแพ็กเกจ หรือใส่ราคาเต็ม (เช่น 490, 1990)
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  บันทึกการอัปเดตเวอร์ชัน (Release Notes)
                </label>
                <textarea
                  rows={2}
                  value={appForm.release_notes}
                  onChange={(e) => setAppForm({ ...appForm, release_notes: e.target.value })}
                  placeholder="เช่น v1.0.0: เปิดตัวระบบใหม่..."
                  className="w-full py-2 px-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-brand-orange"
                />
              </div>

              {/* หน้ารายละเอียด Sale Page (ข้อความ, ภาพ, คลิปวีดีโอ) */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-slate-200 font-bold">
                    หน้ารายละเอียด / Sale Page (ข้อความ, ภาพ, คลิปวิดีโอ)
                  </label>
                  <span className="text-[10px] text-slate-400">
                    แสดงให้ทุกคนอ่านได้ใน `/tools/{appForm.slug || "slug"}`
                  </span>
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    ลิงก์คลิปวิดีโอสาธิต / รีวิว (YouTube หรือ MP4 URL)
                  </label>
                  <input
                    type="text"
                    value={appForm.detail_video_url}
                    onChange={(e) =>
                      setAppForm({ ...appForm, detail_video_url: e.target.value })
                    }
                    placeholder="เช่น https://www.youtube.com/watch?v=... หรือ https://.../demo.mp4"
                    className="w-full py-2 px-3 bg-slate-900 border border-slate-800 rounded-xl text-white font-mono text-[11px] focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    รายละเอียดแบบเต็ม / จุดเด่น / วิธีใช้งาน (ข้อความ)
                  </label>
                  <textarea
                    rows={4}
                    value={appForm.detail_content}
                    onChange={(e) =>
                      setAppForm({ ...appForm, detail_content: e.target.value })
                    }
                    placeholder="เขียนอธิบายฟีเจอร์ จุดเด่น ตัวอย่างการใช้งาน เพื่อปิดการขายบนหน้ารายละเอียด..."
                    className="w-full py-2 px-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-slate-300 font-bold">
                      ภาพตัวอย่าง / Screenshot เพิ่มเติม ({appForm.detail_images.length} รูป)
                    </label>
                    <label className="cursor-pointer px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 font-bold text-[11px] inline-flex items-center gap-1.5">
                      {isUploadingDetailImg ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isUploadingDetailImg ? "กำลังอัปโหลด..." : "+ อัปโหลดภาพประกอบ"}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        disabled={isUploadingDetailImg}
                        onChange={handleUploadDetailImage}
                      />
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={detailImageInput}
                      onChange={(e) => setDetailImageInput(e.target.value)}
                      placeholder="หรือวาง URL รูปภาพแล้วกดเพิ่ม..."
                      className="flex-1 py-1.5 px-2.5 bg-slate-900 border border-slate-800 rounded-lg text-white font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = detailImageInput.trim();
                        if (clean) {
                          setAppForm((prev) => ({
                            ...prev,
                            detail_images: [...prev.detail_images, clean],
                          }));
                          setDetailImageInput("");
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-[11px]"
                    >
                      + เพิ่มรูป
                    </button>
                  </div>

                  {appForm.detail_images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {appForm.detail_images.map((imgUrl, idx) => (
                        <div
                          key={idx}
                          className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-700 bg-slate-900 group"
                        >
                          <img
                            src={imgUrl}
                            alt={`Detail ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setAppForm((prev) => ({
                                ...prev,
                                detail_images: prev.detail_images.filter((_, i) => i !== idx),
                              }))
                            }
                            className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/80 text-rose-400 flex items-center justify-center text-[10px] font-bold opacity-90 hover:opacity-100"
                            title="ลบรูป"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-300 font-bold">หมวดหมู่ App</label>
                    <button
                      type="button"
                      onClick={() => setAddingNewCategory(!addingNewCategory)}
                      className="text-[10px] font-bold text-brand-orange hover:text-amber-300 underline"
                    >
                      {addingNewCategory ? "เลือกจากรายการ" : "+ เพิ่มหมวดใหม่"}
                    </button>
                  </div>

                  {addingNewCategory ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newCategoryInput}
                        onChange={(e) => setNewCategoryInput(e.target.value)}
                        placeholder="ชื่อหมวดหมู่ใหม่..."
                        className="w-full py-2 px-2.5 bg-slate-950 border border-brand-orange rounded-xl text-white text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const clean = newCategoryInput.trim();
                          if (clean) {
                            if (
                              !DEFAULT_APP_CATEGORIES.some((c) => c.value === clean) &&
                              !customCategories.some((c) => c.value === clean)
                            ) {
                              setCustomCategories((prev) => [
                                ...prev,
                                { value: clean, label: `📁 ${clean}` },
                              ]);
                            }
                            setAppForm({ ...appForm, category: clean });
                          }
                          setNewCategoryInput("");
                          setAddingNewCategory(false);
                        }}
                        className="px-2.5 py-2 rounded-xl bg-brand-orange text-white font-bold text-[11px] shrink-0"
                      >
                        ใช้
                      </button>
                    </div>
                  ) : (
                    <select
                      value={appForm.category}
                      onChange={(e) => setAppForm({ ...appForm, category: e.target.value })}
                      className="w-full py-2 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-brand-orange"
                    >
                      {[
                        ...DEFAULT_APP_CATEGORIES,
                        ...customCategories,
                        ...(appForm.category &&
                        !DEFAULT_APP_CATEGORIES.some((c) => c.value === appForm.category) &&
                        !customCategories.some((c) => c.value === appForm.category)
                          ? [{ value: appForm.category, label: `📁 ${appForm.category}` }]
                          : []),
                      ].map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">ป้ายกำกับ (Badge)</label>
                  <select
                    value={appForm.badge}
                    onChange={(e) => setAppForm({ ...appForm, badge: e.target.value })}
                    className="w-full py-2 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-brand-orange"
                  >
                    {[
                      ...DEFAULT_APP_BADGES,
                      ...(appForm.badge &&
                      !DEFAULT_APP_BADGES.some((b) => b.value === appForm.badge)
                        ? [{ value: appForm.badge, label: appForm.badge }]
                        : []),
                    ].map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">ระดับ Tier ขั้นต่ำ</label>
                  <select
                    value={appForm.required_tier}
                    onChange={(e) =>
                      setAppForm({
                        ...appForm,
                        required_tier: e.target.value as "standard" | "premium",
                      })
                    }
                    className="w-full py-2 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-brand-orange"
                  >
                    <option value="standard">Standard</option>
                    <option value="premium">Premium (Buffet)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAppModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingApp}
                  className="flex-1 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-lg shadow-brand-orange/20"
                >
                  {isSavingApp ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>กำลังบันทึก...</span>
                    </>
                  ) : (
                    <span>บันทึกข้อมูล App</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
