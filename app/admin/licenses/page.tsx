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
  KeyRound,
  Layers,
  X,
  Loader2,
  Lock,
  Unlock,
} from "lucide-react";

interface AppCatalogItem {
  id: string;
  slug: string;
  name: string;
  app_type: "desktop" | "web" | "mcp";
}

export default function AdminLicensesPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [apps, setApps] = useState<AppCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);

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
      showAlert("error", "ไม่สามารถดึงข้อมูลสิทธิ์และอุปกรณ์ได้");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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
    const matchEmail = (u.email || "").toLowerCase().includes(q);
    const matchName = (u.full_name || "").toLowerCase().includes(q);
    const matchDevice = (u.apiKey?.devices || []).some(
      (d: any) => d.name?.toLowerCase().includes(q) || d.id?.toLowerCase().includes(q)
    );
    const matchTool = (u.apiKey?.allowed_tools || []).some((t: string) =>
      t.toLowerCase().includes(q)
    );
    return matchEmail || matchName || matchDevice || matchTool;
  });

  const totalKeys = users.filter((u) => Boolean(u.apiKey)).length;
  const totalBoundDevices = users.reduce(
    (sum, u) => sum + (u.apiKey?.devices?.length || 0),
    0
  );
  const customRestrictedCount = users.filter(
    (u) => Array.isArray(u.apiKey?.allowed_tools) && u.apiKey.allowed_tools.length > 0
  ).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30">
              License & Device Lock Control
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            คุมสิทธิ์เข้าใช้ App & อุปกรณ์รายบุคคล
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            จัดการ API Key, กำหนดสิทธิ์ราย App (`allowed_tools`) และรีเซ็ตเครื่องที่ผูกไว้ (`max_devices`)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/apps"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-2 transition-all"
          >
            <Layers className="w-4 h-4 text-brand-orange" />
            <span>ไปหน้าจัดการ App ({apps.length})</span>
          </Link>

          <Link
            href="/admin/users"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-2 transition-all"
          >
            <Sliders className="w-4 h-4" />
            <span>ปรับโควตาเครื่อง</span>
          </Link>

          <button
            onClick={fetchData}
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
          <div className="text-[11px] text-slate-400">สมาชิกทั้งหมด</div>
          <div className="text-2xl font-black text-white mt-1">{users.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">บัญชีที่มี API Key</div>
          <div className="text-2xl font-black text-brand-emerald mt-1">{totalKeys}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">เครื่องที่ผูกไว้ทั้งหมด</div>
          <div className="text-2xl font-black text-teal-400 mt-1">{totalBoundDevices}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">จำกัดสิทธิ์ราย App</div>
          <div className="text-2xl font-black text-brand-orange mt-1">{customRestrictedCount}</div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาด้วยอีเมล, ชื่อสมาชิก, ชื่อเครื่อง (Device Name) หรือรหัส App (เช่น flow_cinema_studio)..."
            className="w-full text-xs bg-transparent border-none text-white placeholder-slate-500 focus:outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer bg-slate-950 border border-slate-800 px-3.5 py-2 rounded-xl shrink-0">
          <input
            type="checkbox"
            checked={showAllUsers}
            onChange={(e) => setShowAllUsers(e.target.checked)}
            className="rounded border-slate-700 bg-slate-950 text-brand-orange focus:ring-0"
          />
          <span>แสดงสมาชิกที่ยังไม่มี API Key ด้วย</span>
        </label>
      </div>

      {/* Licenses Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">สมาชิก</th>
                <th className="py-3.5 px-4">API Key</th>
                <th className="py-3.5 px-4">สิทธิ์เข้าใช้ App (allowed_tools)</th>
                <th className="py-3.5 px-4">เครื่องที่ผูกไว้</th>
                <th className="py-3.5 px-4 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-emerald" />
                    กำลังโหลดข้อมูลสิทธิ์และอุปกรณ์...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    ไม่พบคีย์หรือสมาชิกที่ตรงตามเงื่อนไข
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const key = u.apiKey;
                  const devices = key?.devices || [];
                  const maxDevices = key?.max_devices ?? 2;
                  const isFull = key ? devices.length >= maxDevices : false;
                  const allowedTools: string[] | null = key?.allowed_tools || null;

                  return (
                    <tr key={u.id} className="hover:bg-slate-800/35 transition-colors align-top">
                      {/* Col 1: Member */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-[200px]">
                          <div className="w-9 h-9 rounded-xl bg-brand-emerald/15 text-brand-emerald flex items-center justify-center shrink-0">
                            <KeyRound className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate max-w-[180px]">
                              {u.full_name || "ไม่มีชื่อ"}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Col 2: API Key */}
                      <td className="py-3.5 px-4">
                        {key ? (
                          <div className="space-y-1">
                            <div className="font-mono text-white font-bold">
                              {key.prefix}••••••••
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {key.last_used_at
                                ? `ล่าสุด: ${new Date(key.last_used_at).toLocaleDateString("th-TH")}`
                                : "ยังไม่เคยเรียกใช้"}
                            </div>
                          </div>
                        ) : (
                          <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                            ยังไม่มี API Key
                          </span>
                        )}
                      </td>

                      {/* Col 3: Allowed Tools */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-[260px]">
                          {!allowedTools || allowedTools.length === 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30">
                              <Unlock className="w-3 h-3" />
                              ทุก App ตามแพ็กเกจ
                            </span>
                          ) : allowedTools.includes("__NONE__") ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                              <Lock className="w-3 h-3" />
                              ระงับทั้งหมด
                            </span>
                          ) : (
                            allowedTools.map((slug) => (
                              <span
                                key={slug}
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                              >
                                {slug}
                              </span>
                            ))
                          )}
                        </div>
                      </td>

                      {/* Col 4: Bound Devices */}
                      <td className="py-3.5 px-4">
                        {key ? (
                          <div className="space-y-1.5 min-w-[170px]">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isFull
                                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                  : "bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30"
                              }`}
                            >
                              <Laptop className="w-3 h-3" />
                              {devices.length} / {maxDevices} เครื่อง {isFull ? "(เต็ม)" : ""}
                            </span>
                            {devices.length > 0 && (
                              <div className="space-y-0.5">
                                {devices.map((d: any, i: number) => (
                                  <div
                                    key={i}
                                    className="text-[10px] text-slate-400 truncate max-w-[180px]"
                                    title={d.id}
                                  >
                                    • {d.name || "Unknown Device"}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">-</span>
                        )}
                      </td>

                      {/* Col 5: Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenToolModal(u)}
                            className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-brand-orange/15 hover:bg-brand-orange/25 text-brand-orange border border-brand-orange/30 inline-flex items-center gap-1.5 transition-all"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{key ? "ตั้งค่าสิทธิ์" : "+ สร้างคีย์ & สิทธิ์"}</span>
                          </button>

                          {key && (
                            <button
                              onClick={() => handleReset(u)}
                              disabled={devices.length === 0}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition-all ${
                                devices.length === 0
                                  ? "bg-slate-800/50 text-slate-600 cursor-not-allowed"
                                  : "bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20"
                              }`}
                              title="ล้างรายการเครื่องที่ผูกไว้ทั้งหมด"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>รีเซ็ตเครื่อง</span>
                            </button>
                          )}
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

      {/* Modal: ตั้งค่าสิทธิ์ App รายบุคคล (allowed_tools) */}
      {toolModalUser && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-brand-orange" />
                <h3 className="font-bold text-white text-base">
                  กำหนดสิทธิ์เข้าใช้ App รายบุคคล
                </h3>
              </div>
              <button
                onClick={() => setToolModalUser(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800 text-xs text-slate-300 space-y-1">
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
                      ใช้ได้ทุก App ที่เปิดใช้งานอยู่ในระบบตามแพ็กเกจของสมาชิก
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

                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={customToolInput}
                      onChange={(e) => setCustomToolInput(e.target.value)}
                      placeholder="พิมพ์รหัส toolName เพิ่มเติม เช่น flow_cinema_studio"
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
