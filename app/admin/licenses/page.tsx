"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Laptop,
  ShieldCheck,
  RefreshCw,
  Search,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Cpu,
  KeyRound,
  Plus,
  Edit3,
  Trash2,
  Power,
  Globe,
  Layers,
  X,
  Loader2,
  Lock,
  Unlock,
  Terminal,
  Download,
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

export default function AdminLicensesPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [apps, setApps] = useState<AppCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAllUsers, setShowAllUsers] = useState(false);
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
  });
  const [isSavingApp, setIsSavingApp] = useState(false);
  const [customCategories, setCustomCategories] = useState<Array<{ value: string; label: string }>>([]);
  const [addingNewCategory, setAddingNewCategory] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");

  // Modal ตั้งค่าสิทธิ์ App รายบุคคล (allowed_tools)
  const [toolModalUser, setToolModalUser] = useState<any | null>(null);
  const [toolAccessMode, setToolAccessMode] = useState<"all" | "custom" | "none">("all");
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [customToolInput, setCustomToolInput] = useState("");
  const [isSavingTools, setIsSavingTools] = useState(false);

  const showAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4500);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, appsRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/admin/apps?all=true"),
      ]);

      if (usersRes.ok) {
        const uData = await usersRes.json();
        setUsers(uData.users || []);
      }
      if (appsRes.ok) {
        const aData = await appsRes.json();
        setApps(aData.apps || []);
      }
    } catch (err) {
      console.error(err);
      showAlert("error", "ไม่สามารถดึงข้อมูลระบบ App และคีย์ได้");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // เปิด Modal เพิ่ม App ใหม่
  const handleOpenCreateApp = () => {
    setEditingApp(null);
    setAppForm({
      slug: "",
      name: "",
      description: "",
      release_notes: "",
      app_type: "desktop",
      category: "AI Video Studio",
      download_url: "#",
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
      os: "Windows / Mac",
      file_size: "Portable ZIP",
      badge: "PORTABLE",
      order_number: apps.length + 1,
    });
    setAppModalOpen(true);
  };

  // เปิด Modal แก้ไข App
  const handleOpenEditApp = (app: AppCatalogItem) => {
    setEditingApp(app);
    const cleanVer = String(app.min_version || "2.1.0").replace(/^v/i, "");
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
    });
    setAppModalOpen(true);
  };

  // เพิ่มลิงก์ดาวน์โหลดแยกตาม OS (Windows / macOS / Linux)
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
        version: appForm.min_version || "v1.0.0",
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

  // บันทึก App (เพิ่มใหม่ หรือ แก้ไข)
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
        fetchData();
      } else {
        showAlert("error", data.error || "บันทึกข้อมูล App ไม่สำเร็จ");
      }
    } catch (err) {
      showAlert("error", "เกิดข้อผิดพลาดในการบันทึก App");
    } finally {
      setIsSavingApp(false);
    }
  };

  // สลับสถานะเปิด/ปิด App ทั้งระบบ (Master Kill-Switch)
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
        fetchData();
      } else {
        showAlert("error", data.error || "ไม่สามารถเปลี่ยนสถานะ App ได้");
      }
    } catch (err) {
      showAlert("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    }
  };

  // ลบ App
  const handleDeleteApp = async (app: AppCatalogItem) => {
    if (!confirm(`ยืนยันการลบแอป "${app.name}" (${app.slug}) ออกจากระบบ?`)) return;
    try {
      const res = await fetch(`/api/admin/apps?id=${encodeURIComponent(app.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        fetchData();
      } else {
        showAlert("error", data.error || "ไม่สามารถลบ App ได้");
      }
    } catch (err) {
      showAlert("error", "เกิดข้อผิดพลาดในการลบ App");
    }
  };

  // รีเซ็ตอุปกรณ์ของผู้ใช้
  const handleReset = async (user: any) => {
    if (!user.apiKey) return;
    if (
      !confirm(
        `ยืนยันการล้างรายการอุปกรณ์ของ ${user.email}? คอมพิวเตอร์ที่เคยผูกไว้จะหลุดทั้งหมดและสามารถผูกเครื่องใหม่ได้ทันที`
      )
    )
      return;

    try {
      const res = await fetch("/api/admin/users/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyId: user.apiKey.id,
          action: "reset",
        }),
      });

      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        fetchData();
      } else {
        showAlert("error", data.error || "เกิดข้อผิดพลาด");
      }
    } catch (err) {
      showAlert("error", "ไม่สามารถรีเซ็ตอุปกรณ์ได้");
    }
  };

  // เปิด Modal ตั้งค่าสิทธิ์ App รายบุคคล (allowed_tools)
  const handleOpenToolModal = (user: any) => {
    setToolModalUser(user);
    const allowed: string[] | null = user.apiKey?.allowed_tools || null;
    if (!allowed || allowed.length === 0) {
      setToolAccessMode("all");
      setSelectedTools(apps.map((a) => a.slug));
    } else if (allowed.includes("__NONE__")) {
      setToolAccessMode("none");
      setSelectedTools([]);
    } else {
      setToolAccessMode("custom");
      setSelectedTools(allowed);
    }
    setCustomToolInput("");
  };

  const toggleToolSlug = (slug: string) => {
    setSelectedTools((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleAddCustomToolSlug = () => {
    const clean = customToolInput.trim().toLowerCase();
    if (!clean) return;
    if (!selectedTools.includes(clean)) {
      setSelectedTools((prev) => [...prev, clean]);
    }
    setCustomToolInput("");
  };

  // บันทึกสิทธิ์ App รายบุคคล
  const handleSaveUserTools = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toolModalUser) return;
    setIsSavingTools(true);

    try {
      let allowedPayload: string[] | null = null;
      if (toolAccessMode === "all") {
        allowedPayload = null;
      } else if (toolAccessMode === "none") {
        allowedPayload = ["__NONE__"];
      } else {
        allowedPayload = selectedTools.length > 0 ? selectedTools : ["__NONE__"];
      }

      // หากผู้ใช้นี้ยังไม่มี API Key ให้สร้างคีย์พร้อมกำหนดสิทธิ์เลย
      if (!toolModalUser.apiKey) {
        const createRes = await fetch("/api/admin/users/devices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create_key_for_user",
            targetUserId: toolModalUser.user_id,
            maxDevices: 2,
            allowedTools: allowedPayload,
          }),
        });
        const createData = await createRes.json();
        if (createRes.ok) {
          showAlert("success", createData.message);
          setToolModalUser(null);
          fetchData();
        } else {
          showAlert("error", createData.error || "ไม่สามารถสร้างคีย์และบันทึกสิทธิ์ได้");
        }
        return;
      }

      const res = await fetch("/api/admin/users/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyId: toolModalUser.apiKey.id,
          action: "update_tools",
          allowedTools: allowedPayload,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        setToolModalUser(null);
        fetchData();
      } else {
        showAlert("error", data.error || "ไม่สามารถบันทึกสิทธิ์ App ได้");
      }
    } catch (err) {
      showAlert("error", "เกิดข้อผิดพลาดในการบันทึกสิทธิ์ App");
    } finally {
      setIsSavingTools(false);
    }
  };

  const filtered = users.filter((u) => {
    if (!showAllUsers && !u.apiKey) return false;
    const q = search.toLowerCase();
    const matchEmail = u.email.toLowerCase().includes(q);
    const matchName = u.full_name.toLowerCase().includes(q);
    const matchDevice = (u.apiKey?.devices || []).some(
      (d: any) => d.name?.toLowerCase().includes(q) || d.id?.toLowerCase().includes(q)
    );
    const matchTool = (u.apiKey?.allowed_tools || []).some((t: string) =>
      t.toLowerCase().includes(q)
    );
    return matchEmail || matchName || matchDevice || matchTool;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30">
              App Catalog • License & Device Lock
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            จัดการ App ในระบบ & ควบคุมสิทธิ์การใช้งาน
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            เพิ่มแอปใหม่ (เช่น MovieStudio Portable), เปิด/ปิดสิทธิ์ราย App (`allowed_tools`), และจัดการโควตาเครื่องคอมพิวเตอร์
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleOpenCreateApp}
            className="flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold bg-brand-orange hover:bg-brand-orange-hover text-white transition-all shadow-lg shadow-brand-orange/20"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่ม App ใหม่</span>
          </button>

          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-2 py-2 px-3.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all border border-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-brand-emerald" : ""}`} />
            <span>รีเฟรช</span>
          </button>
        </div>
      </div>

      {alert && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-3 animate-in slide-in-from-top ${
            alert.type === "success"
              ? "bg-brand-emerald/15 border border-brand-emerald/30 text-brand-emerald"
              : "bg-rose-500/15 border border-rose-500/30 text-rose-400"
          }`}
        >
          {alert.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span className="font-medium">{alert.message}</span>
        </div>
      )}

      {/* =====================================================================
          SECTION 1: ระบบจัดการรายการ App (App Catalog & Master Kill-Switch)
      ===================================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-orange/15 text-brand-orange flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                รายการ App ที่เชื่อมต่อระบบตรวจสิทธิ์ ({apps.length} แอป)
              </h2>
              <p className="text-xs text-slate-400">
                รหัส <code className="text-brand-emerald font-mono">slug</code> ใช้ตรงกับฟิลด์{" "}
                <code className="text-brand-orange font-mono">toolName</code> ที่แอปส่งเข้า{" "}
                <code className="text-slate-300 font-mono">POST /api/v1/mcp/verify</code> และแสดงในหน้า{" "}
                <Link href="/tools" className="text-brand-emerald underline">
                  /tools
                </Link>
              </p>
            </div>
          </div>

          <button
            onClick={handleOpenCreateApp}
            className="self-start sm:self-auto py-2 px-3.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-3.5 h-3.5 text-brand-orange" />
            <span>ลงทะเบียน App เพิ่ม</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {apps.map((app) => (
            <div
              key={app.id}
              className={`rounded-2xl p-5 border transition-all flex flex-col justify-between space-y-4 ${
                app.is_active
                  ? "bg-slate-950/70 border-slate-800 hover:border-slate-700"
                  : "bg-slate-950/30 border-rose-500/30 opacity-75"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        app.app_type === "desktop"
                          ? "bg-teal-500/15 text-teal-300 border border-teal-500/30"
                          : app.app_type === "web"
                          ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                          : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      }`}
                    >
                      {app.app_type === "desktop" ? (
                        <Laptop className="w-4 h-4" />
                      ) : app.app_type === "web" ? (
                        <Globe className="w-4 h-4" />
                      ) : (
                        <Terminal className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-white text-sm">{app.name}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30">
                          {app.badge || "APP"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                        <span>
                          toolName:{" "}
                          <code className="text-brand-orange font-mono font-bold">{app.slug}</code>
                        </span>
                        <span>•</span>
                        <span>{app.min_version}</span>
                        <span>•</span>
                        <span className="uppercase font-bold text-[10px] text-slate-300">
                          ขั้นต่ำ: {app.required_tier}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      app.is_active
                        ? "bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30"
                        : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                    }`}
                  >
                    {app.is_active ? "● เปิดใช้งาน" : "● ปิดชั่วคราว"}
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                  {app.description}
                </p>

                <div className="bg-slate-900/90 rounded-xl p-2.5 border border-slate-800/80 text-[11px] text-slate-400 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      URL หลัก:{" "}
                      <code className="text-slate-200 font-mono">
                        {app.download_url && app.download_url !== "#"
                          ? app.download_url
                          : "ยังไม่ได้ระบุลิงก์ไฟล์ (แสดงคู่มือติดตั้ง)"}
                      </code>
                    </span>
                    <span className="text-[10px] text-slate-500 shrink-0">{app.os}</span>
                  </div>

                  {Array.isArray(app.download_links) && app.download_links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800/70">
                      {app.download_links.map((dl, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                            dl.url && dl.url !== "#"
                              ? "bg-brand-emerald/15 text-brand-emerald border-brand-emerald/30"
                              : "bg-slate-800 text-slate-400 border-slate-700"
                          }`}
                        >
                          <Download className="w-2.5 h-2.5" />
                          {dl.os}: {dl.label} ({dl.version})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEditApp(app)}
                    className="py-1.5 px-3 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-all"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>แก้ไข App / ลิงก์ดาวน์โหลด</span>
                  </button>
                  <button
                    onClick={() => handleDeleteApp(app)}
                    className="p-1.5 rounded-xl text-xs bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all"
                    title="ลบ App"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  onClick={() => handleToggleAppActive(app)}
                  className={`py-1.5 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all ${
                    app.is_active
                      ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30"
                      : "bg-brand-emerald/15 hover:bg-brand-emerald/25 text-brand-emerald border-brand-emerald/30"
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{app.is_active ? "ปิดปรับปรุง" : "เปิดใช้งาน"}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* =====================================================================
          SECTION 2: ค้นหาและควบคุมสิทธิ์การใช้ App & เครื่องรายบุคคล
      ===================================================================== */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              ควบคุมสิทธิ์การใช้ App (`allowed_tools`) & เครื่องที่ผูกไว้รายบุคคล
            </h2>
            <p className="text-xs text-slate-400">
              กำหนดว่าสมาชิกแต่ละคนสามารถเข้าใช้ App ใดได้บ้าง (เช่น อนุญาตเฉพาะ{" "}
              <code className="text-brand-orange font-mono">moviestudio-portable</code>) และรีเซ็ตเครื่องที่ผูกไว้
            </p>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl">
            <input
              type="checkbox"
              checked={showAllUsers}
              onChange={(e) => setShowAllUsers(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950 text-brand-orange focus:ring-0"
            />
            <span>แสดงสมาชิกที่ยังไม่มี API Key ด้วย</span>
          </label>
        </div>

        {/* Search */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาด้วยอีเมล, ชื่อสมาชิก, ชื่อคอมพิวเตอร์ (Device Name) หรือรหัส App (เช่น moviestudio-portable)..."
            className="w-full text-xs bg-transparent border-none text-white placeholder-slate-500 focus:outline-none"
          />
        </div>

        {/* Licenses Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.length === 0 ? (
            <div className="col-span-full bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center text-xs text-slate-500">
              {loading ? "กำลังค้นหาข้อมูลอุปกรณ์..." : "ไม่พบคีย์หรือสมาชิกที่ตรงตามเงื่อนไข"}
            </div>
          ) : (
            filtered.map((u) => {
              const key = u.apiKey;
              const devices = key?.devices || [];
              const maxDevices = key?.max_devices ?? 2;
              const isFull = key ? devices.length >= maxDevices : false;
              const allowedTools: string[] | null = key?.allowed_tools || null;

              return (
                <div
                  key={u.id}
                  className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 hover:border-slate-700 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3.5">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-brand-emerald/15 text-brand-emerald flex items-center justify-center font-bold text-xs shrink-0">
                          <KeyRound className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-white text-sm truncate">{u.full_name}</h3>
                          <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                        </div>
                      </div>

                      {key ? (
                        <div className="text-right">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isFull
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                : "bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30"
                            }`}
                          >
                            <Laptop className="w-3 h-3" />
                            {devices.length} / {maxDevices} เครื่อง {isFull ? "(เต็ม)" : ""}
                          </span>
                        </div>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                          ยังไม่มี API Key
                        </span>
                      )}
                    </div>

                    {/* Key Info */}
                    {key && (
                      <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800/80 text-[11px] font-mono text-slate-400 flex items-center justify-between">
                        <span>
                          Key Prefix: <strong className="text-white">{key.prefix}••••••••</strong>
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {key.last_used_at
                            ? `ใช้งานล่าสุด: ${new Date(key.last_used_at).toLocaleDateString("th-TH")}`
                            : "ยังไม่เคยเรียกใช้งาน"}
                        </span>
                      </div>
                    )}

                    {/* Allowed Tools Entitlements */}
                    <div className="bg-slate-950/70 rounded-2xl p-3.5 border border-slate-800/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-brand-orange" />
                          สิทธิ์เข้าใช้ App (allowed_tools)
                        </span>
                        <button
                          onClick={() => handleOpenToolModal(u)}
                          className="text-[11px] font-bold text-brand-orange hover:text-amber-300 underline"
                        >
                          {key ? "ตั้งค่าสิทธิ์ App" : "+ สร้างคีย์ & ตั้งค่าสิทธิ์ App"}
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {!allowedTools || allowedTools.length === 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30">
                            <Unlock className="w-3 h-3" />
                            อนุญาตทุก App ตามแพ็กเกจสมาชิก
                          </span>
                        ) : allowedTools.includes("__NONE__") ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                            <Lock className="w-3 h-3" />
                            ระงับการเข้าใช้ App ทั้งหมด
                          </span>
                        ) : (
                          allowedTools.map((slug) => (
                            <span
                              key={slug}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                            >
                              ✓ {slug}
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Devices List */}
                    {key && (
                      <div>
                        <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <Cpu className="w-3 h-3 text-brand-orange" />
                          <span>รายการเครื่องที่ผูกไว้จริง ({devices.length})</span>
                        </h4>

                        {devices.length === 0 ? (
                          <p className="text-xs text-slate-500 italic bg-slate-950/40 p-3 rounded-xl border border-slate-800/40">
                            ยังไม่มีอุปกรณ์ผูกกับคีย์นี้ (พร้อมให้เปิดใช้งานจากเครื่องใหม่ได้ทันที)
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {devices.map((d: any, i: number) => (
                              <div
                                key={d.id || i}
                                className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <Laptop className="w-4 h-4 text-brand-emerald shrink-0" />
                                  <div className="flex flex-col">
                                    <span className="font-bold text-white text-[11px]">
                                      {d.name || "Unnamed Computer"}
                                    </span>
                                    <span className="text-[9px] text-slate-500 font-mono">
                                      HWID: {d.id?.substring(0, 20)}
                                    </span>
                                  </div>
                                </div>

                                <div className="text-right text-[10px] text-slate-400">
                                  <div>
                                    {d.last_active
                                      ? new Date(d.last_active).toLocaleDateString("th-TH")
                                      : "Active"}
                                  </div>
                                  <span className="text-[9px] text-brand-emerald">ผูกแล้ว</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                    <Link
                      href={`/admin/users?search=${encodeURIComponent(u.email)}`}
                      className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                    >
                      <Sliders className="w-3 h-3" />
                      <span>ปรับแพ็กเกจ / โควตาเครื่อง</span>
                    </Link>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenToolModal(u)}
                        className="py-1.5 px-3 rounded-xl text-xs font-semibold bg-brand-orange/15 hover:bg-brand-orange/25 text-brand-orange border border-brand-orange/30 transition-all"
                      >
                        คุมสิทธิ์ App
                      </button>

                      {key && (
                        <button
                          onClick={() => handleReset(u)}
                          disabled={devices.length === 0}
                          className="py-1.5 px-3 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-all flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>ล้างเครื่อง</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* =====================================================================
          MODAL 1: เพิ่ม / แก้ไข App ในระบบ (App Catalog Modal)
      ===================================================================== */}
      {appModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl my-8">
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
                    placeholder="เช่น moviestudio-portable"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-brand-orange"
                  />
                  <span className="text-[10px] text-slate-500">
                    ต้องตรงกับ `toolName` ที่โปรแกรมส่งเข้า `/api/v1/mcp/verify`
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
                    <option value="desktop">โปรแกรมรันในเครื่อง (Desktop / Portable)</option>
                    <option value="web">เว็บแอปออนไลน์ (Cloud / SSO)</option>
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
                    placeholder="เช่น MovieStudio Portable (AI Short-Film Studio)"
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
                    placeholder="เช่น 2.1.0"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-brand-emerald/60 rounded-xl text-brand-emerald font-mono font-bold focus:outline-none focus:border-brand-emerald"
                  />
                  <span className="text-[10px] text-slate-400">
                    ซิงค์แจ้งอัปเดตไปยังตัวโปรแกรมอัตโนมัติ
                  </span>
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

              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  บันทึกการอัปเดตเวอร์ชันนี้ (Release Notes / Changelog)
                </label>
                <textarea
                  rows={2}
                  value={appForm.release_notes}
                  onChange={(e) => setAppForm({ ...appForm, release_notes: e.target.value })}
                  placeholder="เช่น v2.1.0: เพิ่มระบบแจ้งเตือนอัปเดตอัตโนมัติ, รองรับ Windows / macOS / Linux..."
                  className="w-full py-2 px-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-brand-orange"
                />
              </div>

              {/* รายการลิงก์ดาวน์โหลดแยกตาม OS / เวอร์ชัน (รองรับมากกว่า 1 ลิงก์ เช่น Windows, macOS, Linux) */}
              {appForm.app_type === "desktop" ? (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <label className="block text-slate-200 font-bold">
                        ลิงก์ดาวน์โหลดแยกตาม OS / เวอร์ชัน (รองรับหลายลิงก์ เช่น Bunny.net CDN)
                      </label>
                      <span className="text-[10px] text-slate-400">
                        เพิ่มลิงก์สำหรับ Windows, macOS, Linux หรือแยกเวอร์ชันได้ไม่จำกัด
                      </span>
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
                      ยังไม่มีลิงก์แยกตาม OS กดปุ่ม + Windows / + macOS / + Linux ด้านบนเพื่อเพิ่มลิงก์
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                      {appForm.download_links.map((dl, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5"
                        >
                          <div className="grid grid-cols-12 gap-2 items-center">
                            <div className="col-span-4">
                              <select
                                value={dl.os}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "os", e.target.value)
                                }
                                className="w-full py-1.5 px-2.5 bg-slate-950 border border-slate-800 rounded-lg text-white text-[11px] font-bold"
                              >
                                <option value="Windows">🪟 Windows</option>
                                <option value="macOS">🍎 macOS</option>
                                <option value="Linux">🐧 Linux</option>
                                <option value="Other">📦 อื่นๆ</option>
                              </select>
                            </div>

                            <div className="col-span-7">
                              <input
                                type="text"
                                value={dl.label}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "label", e.target.value)
                                }
                                placeholder="ชื่อปุ่ม เช่น Windows 64-bit (Portable .zip)"
                                className="w-full py-1.5 px-2.5 bg-slate-950 border border-slate-800 rounded-lg text-white text-[11px]"
                              />
                            </div>

                            <div className="col-span-1 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveDownloadLink(idx)}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                                title="ลบลิงก์นี้"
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
                                placeholder="เวอร์ชัน (v1.0.0)"
                                className="w-full py-1.5 px-2.5 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono text-[11px]"
                              />
                            </div>

                            <div className="col-span-3">
                              <input
                                type="text"
                                value={dl.file_size}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "file_size", e.target.value)
                                }
                                placeholder="ขนาดไฟล์ (85 MB)"
                                className="w-full py-1.5 px-2.5 bg-slate-950 border border-slate-800 rounded-lg text-white text-[11px]"
                              />
                            </div>

                            <div className="col-span-6">
                              <input
                                type="text"
                                value={dl.url}
                                onChange={(e) =>
                                  handleUpdateDownloadLink(idx, "url", e.target.value)
                                }
                                placeholder="ลิงก์ Bunny.net CDN เช่น https://aifullfill.b-cdn.net/..."
                                className="w-full py-1.5 px-2.5 bg-slate-950 border border-slate-800 rounded-lg text-brand-emerald font-mono text-[11px] focus:outline-none focus:border-brand-emerald"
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
                    URL เปิดเว็บแอป / SSO Endpoint (สำหรับหน้า `/tools`)
                  </label>
                  <input
                    type="text"
                    value={appForm.download_url}
                    onChange={(e) => setAppForm({ ...appForm, download_url: e.target.value })}
                    placeholder="เช่น /api/tools/moviestudio-sso หรือ https://studio.aifullfill.com"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-brand-orange"
                  />
                </div>
              )}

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
                  <label className="block text-slate-300 font-bold mb-1">แพ็กเกจขั้นต่ำ</label>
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

      {/* =====================================================================
          MODAL 2: ตั้งค่าสิทธิ์การใช้ App รายบุคคล (allowed_tools Modal)
      ===================================================================== */}
      {toolModalUser && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-brand-orange" />
                <h3 className="font-bold text-white text-base">
                  กำหนดสิทธิ์การใช้ App (`allowed_tools`)
                </h3>
              </div>
              <button
                onClick={() => setToolModalUser(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-400 bg-slate-950 p-3 rounded-2xl border border-slate-800 space-y-1">
              <div>
                สมาชิก: <strong className="text-white">{toolModalUser.full_name}</strong>
              </div>
              <div>
                อีเมล: <strong className="text-brand-orange">{toolModalUser.email}</strong>
              </div>
            </div>

            <form onSubmit={handleSaveUserTools} className="space-y-4 text-xs">
              <div className="space-y-2">
                <label className="block text-slate-300 font-bold">รูปแบบการอนุญาตสิทธิ์ App</label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all ${
                    toolAccessMode === "all"
                      ? "bg-brand-emerald/15 border-brand-emerald text-white"
                      : "bg-slate-950 border-slate-800 text-slate-400"
                  }`}
                >
                  <input
                    type="radio"
                    name="toolAccessMode"
                    checked={toolAccessMode === "all"}
                    onChange={() => setToolAccessMode("all")}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-brand-emerald">
                      อนุญาตทุก App ตามแพ็กเกจสมาชิก (ค่าเริ่มต้น)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      ใช้ได้ทั้ง MovieStudio Portable, MovieStudio Cloud และทุก App ที่เปิดใช้งาน
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all ${
                    toolAccessMode === "custom"
                      ? "bg-brand-orange/15 border-brand-orange text-white"
                      : "bg-slate-950 border-slate-800 text-slate-400"
                  }`}
                >
                  <input
                    type="radio"
                    name="toolAccessMode"
                    checked={toolAccessMode === "custom"}
                    onChange={() => setToolAccessMode("custom")}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-brand-orange">
                      เลือกอนุญาตเฉพาะบาง App (`allowed_tools`)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      ติ๊กเลือกเฉพาะรหัส App ที่ต้องการอนุญาตให้คีย์นี้เรียกใช้งานได้
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all ${
                    toolAccessMode === "none"
                      ? "bg-rose-500/15 border-rose-500 text-white"
                      : "bg-slate-950 border-slate-800 text-slate-400"
                  }`}
                >
                  <input
                    type="radio"
                    name="toolAccessMode"
                    checked={toolAccessMode === "none"}
                    onChange={() => setToolAccessMode("none")}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-rose-400">ระงับการเข้าใช้ App ทั้งหมดชั่วคราว</div>
                    <div className="text-[11px] text-slate-400">
                      บล็อกการยืนยันสิทธิ์ผ่าน `/api/v1/mcp/verify` และ SSO ทุกตัว
                    </div>
                  </div>
                </label>
              </div>

              {toolAccessMode === "custom" && (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                  <div className="text-[11px] font-bold text-slate-300">
                    ติ๊กเลือก App ที่อนุญาตให้ใช้งาน:
                  </div>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {apps.map((app) => (
                      <label
                        key={app.slug}
                        className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedTools.includes(app.slug)}
                            onChange={() => toggleToolSlug(app.slug)}
                            className="rounded border-slate-700 bg-slate-950 text-brand-orange"
                          />
                          <div>
                            <div className="font-bold text-white text-xs">{app.name}</div>
                            <div className="text-[10px] font-mono text-brand-orange">{app.slug}</div>
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                          {app.app_type}
                        </span>
                      </label>
                    ))}

                    {/* แสดง slug พิเศษที่อยู่นอกรายการมาตรฐาน */}
                    {selectedTools
                      .filter((slug) => !apps.some((a) => a.slug === slug))
                      .map((slug) => (
                        <label
                          key={slug}
                          className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={true}
                              onChange={() => toggleToolSlug(slug)}
                            />
                            <span className="font-mono text-xs text-indigo-300">{slug}</span>
                          </div>
                          <span className="text-[10px] text-slate-500">Custom</span>
                        </label>
                      ))}
                  </div>

                  {/* เพิ่มรหัส toolName เอง */}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={customToolInput}
                      onChange={(e) => setCustomToolInput(e.target.value)}
                      placeholder="พิมพ์รหัส toolName เพิ่มเติม เช่น moviestudio-portable"
                      className="flex-1 py-1.5 px-2.5 bg-slate-900 border border-slate-800 rounded-xl text-white font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomToolSlug}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-[11px]"
                    >
                      + เพิ่ม
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setToolModalUser(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingTools}
                  className="flex-1 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {isSavingTools ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>กำลังบันทึก...</span>
                    </>
                  ) : (
                    <span>บันทึกสิทธิ์ App</span>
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
