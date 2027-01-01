"use client";

import React, { useState, useEffect } from "react";
import {
  Tag,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  Power,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Copy,
  Check,
} from "lucide-react";

interface PromotionItem {
  id: string;
  code: string;
  name: string;
  description: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_discount_amount: number | null;
  min_order_amount: number;
  applicable_package_slugs: string[];
  max_uses: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  access_starts_at: string | null;
  access_expires_at: string | null;
  is_active: boolean;
}

interface PackageOption {
  id: string;
  slug: string;
  name: string;
  price: number;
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

export default function AdminPromotionsPage() {
  const [promotions, setPromotions] = useState<PromotionItem[]>([]);
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromotionItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [form, setForm] = useState({
    code: "",
    name: "",
    description: "",
    discount_type: "percent" as "percent" | "fixed",
    discount_value: "10",
    max_discount_amount: "",
    min_order_amount: "0",
    applicable_package_slugs: [] as string[],
    max_uses: "",
    starts_at: "",
    expires_at: "",
    access_starts_at: "",
    access_expires_at: "",
    is_active: true,
  });

  const showAlert = (type: "success" | "error", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4500);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [promoRes, pkgRes] = await Promise.all([
        fetch("/api/admin/promotions"),
        fetch("/api/admin/packages"),
      ]);
      if (promoRes.ok) {
        const d = await promoRes.json();
        setPromotions(d.promotions || []);
      }
      if (pkgRes.ok) {
        const pd = await pkgRes.json();
        setPackages(pd.packages || []);
      }
    } catch (err) {
      console.error(err);
      showAlert("error", "ไม่สามารถดึงข้อมูลโปรโมชั่นได้");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenCreate = () => {
    setEditingPromo(null);
    setForm({
      code: "",
      name: "",
      description: "",
      discount_type: "percent",
      discount_value: "10",
      max_discount_amount: "",
      min_order_amount: "0",
      applicable_package_slugs: [],
      max_uses: "",
      starts_at: "",
      expires_at: "",
      access_starts_at: "",
      access_expires_at: "",
      is_active: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (promo: PromotionItem) => {
    setEditingPromo(promo);
    setForm({
      code: promo.code,
      name: promo.name,
      description: promo.description || "",
      discount_type: promo.discount_type,
      discount_value: String(promo.discount_value),
      max_discount_amount:
        promo.max_discount_amount !== null ? String(promo.max_discount_amount) : "",
      min_order_amount: String(promo.min_order_amount || 0),
      applicable_package_slugs: Array.isArray(promo.applicable_package_slugs)
        ? promo.applicable_package_slugs
        : [],
      max_uses: promo.max_uses !== null ? String(promo.max_uses) : "",
      starts_at: toDatetimeLocal(promo.starts_at),
      expires_at: toDatetimeLocal(promo.expires_at),
      access_starts_at: toDatetimeLocal(promo.access_starts_at),
      access_expires_at: toDatetimeLocal(promo.access_expires_at),
      is_active: promo.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const method = editingPromo ? "PATCH" : "POST";
      const payload = editingPromo ? { id: editingPromo.id, ...form } : form;
      const res = await fetch("/api/admin/promotions", {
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
        showAlert("error", data.error || "บันทึกโค้ดส่วนลดไม่สำเร็จ");
      }
    } catch {
      showAlert("error", "เกิดข้อผิดพลาดในการบันทึก");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (promo: PromotionItem) => {
    try {
      const res = await fetch("/api/admin/promotions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: promo.id, is_active: !promo.is_active }),
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        fetchData();
      } else {
        showAlert("error", data.error || "เปลี่ยนสถานะไม่สำเร็จ");
      }
    } catch {
      showAlert("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    }
  };

  const handleDelete = async (promo: PromotionItem) => {
    if (!confirm(`ยืนยันการลบโค้ด "${promo.code}"?`)) return;
    try {
      const res = await fetch(`/api/admin/promotions?id=${encodeURIComponent(promo.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        showAlert("success", data.message);
        fetchData();
      } else {
        showAlert("error", data.error || "ลบไม่สำเร็จ");
      }
    } catch {
      showAlert("error", "เกิดข้อผิดพลาดในการลบ");
    }
  };

  const handleCopy = (promo: PromotionItem) => {
    navigator.clipboard.writeText(promo.code);
    setCopiedId(promo.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const activeCount = promotions.filter((p) => p.is_active).length;
  const totalUsed = promotions.reduce((s, p) => s + (p.used_count || 0), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-orange/20 text-brand-orange border border-brand-orange/30">
              Promotions & Discount Codes
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            จัดการโปรโมชั่น & โค้ดส่วนลด
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            สร้างโค้ดลดราคาแบบเปอร์เซ็นต์ (%) หรือลดเป็นบาท พร้อมกำหนดวันหมดอายุ จำนวนสิทธิ์ และแพ็กเกจที่ใช้ได้
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleOpenCreate}
            className="px-4 py-2 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-brand-orange/20"
          >
            <Plus className="w-4 h-4" />
            <span>สร้างโค้ดส่วนลด</span>
          </button>
          <button
            onClick={fetchData}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>รีเฟรช</span>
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

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">โค้ดทั้งหมด</div>
          <div className="text-2xl font-black text-white mt-1">{promotions.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">เปิดใช้งานอยู่</div>
          <div className="text-2xl font-black text-brand-emerald mt-1">{activeCount}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">ถูกใช้ไปแล้วรวม</div>
          <div className="text-2xl font-black text-brand-orange mt-1">{totalUsed} ครั้ง</div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">โค้ด / ชื่อโปรโมชั่น</th>
                <th className="py-3.5 px-4">ส่วนลด</th>
                <th className="py-3.5 px-4">เงื่อนไข</th>
                <th className="py-3.5 px-4">จำนวนสิทธิ์</th>
                <th className="py-3.5 px-4">ระยะเวลา</th>
                <th className="py-3.5 px-4 text-center">สถานะ</th>
                <th className="py-3.5 px-4 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {loading && promotions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-orange" />
                    กำลังโหลดรายการโปรโมชั่น...
                  </td>
                </tr>
              ) : promotions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    ยังไม่มีโค้ดส่วนลด กดปุ่ม &ldquo;สร้างโค้ดส่วนลด&rdquo; ด้านบนเพื่อเริ่มต้น
                  </td>
                </tr>
              ) : (
                promotions.map((promo) => (
                  <tr
                    key={promo.id}
                    className={`hover:bg-slate-800/35 transition-colors ${
                      !promo.is_active ? "opacity-60" : ""
                    }`}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 font-mono font-extrabold text-brand-orange">
                          {promo.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(promo)}
                          className="text-slate-400 hover:text-white"
                          title="คัดลอกโค้ด"
                        >
                          {copiedId === promo.id ? (
                            <Check className="w-3.5 h-3.5 text-brand-emerald" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="font-bold text-white mt-1">{promo.name}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono font-extrabold text-brand-emerald">
                        {promo.discount_type === "percent"
                          ? `ลด ${promo.discount_value}%`
                          : `ลด ฿${Number(promo.discount_value).toLocaleString()}`}
                      </div>
                      {promo.max_discount_amount ? (
                        <div className="text-[10px] text-slate-400">
                          สูงสุด ฿{Number(promo.max_discount_amount).toLocaleString()}
                        </div>
                      ) : null}
                    </td>

                    <td className="py-3.5 px-4 text-[11px] text-slate-300 space-y-0.5">
                      <div>
                        ขั้นต่ำ:{" "}
                        {Number(promo.min_order_amount) > 0
                          ? `฿${Number(promo.min_order_amount).toLocaleString()}`
                          : "ไม่มี"}
                      </div>
                      <div className="text-slate-400">
                        {Array.isArray(promo.applicable_package_slugs) &&
                        promo.applicable_package_slugs.length > 0
                          ? `เฉพาะ: ${promo.applicable_package_slugs.join(", ")}`
                          : "ใช้ได้ทุกแพ็กเกจ"}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-200">
                      {promo.used_count} / {promo.max_uses ?? "∞"}
                    </td>

                    <td className="py-3.5 px-4 text-[11px] text-slate-400 space-y-0.5">
                      <div>
                        ใช้โค้ด:{" "}
                        {promo.starts_at
                          ? new Date(promo.starts_at).toLocaleDateString("th-TH")
                          : "ทันที"}{" "}
                        –{" "}
                        {promo.expires_at
                          ? new Date(promo.expires_at).toLocaleDateString("th-TH")
                          : "ไม่จำกัด"}
                      </div>
                      {(promo.access_starts_at || promo.access_expires_at) && (
                        <div className="text-brand-emerald font-semibold">
                          สิทธิ์เรียน:{" "}
                          {promo.access_starts_at
                            ? new Date(promo.access_starts_at).toLocaleDateString("th-TH")
                            : "ทันที"}{" "}
                          –{" "}
                          {promo.access_expires_at
                            ? new Date(promo.access_expires_at).toLocaleDateString("th-TH")
                            : "ตามแพ็กเกจ"}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleToggleActive(promo)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          promo.is_active
                            ? "bg-brand-emerald/15 text-brand-emerald border-brand-emerald/30"
                            : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        <span>{promo.is_active ? "เปิด" : "ปิด"}</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(promo)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>
                        <button
                          onClick={() => handleDelete(promo)}
                          className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20"
                          title="ลบโค้ด"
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

      {/* Modal Create/Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-brand-orange" />
                <h3 className="text-base font-bold text-white">
                  {editingPromo ? `แก้ไขโค้ด: ${editingPromo.code}` : "สร้างโค้ดส่วนลดใหม่"}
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
                  <label className="block text-slate-300 font-bold mb-1">รหัสโค้ดส่วนลด *</label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="เช่น LAUNCH20"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-brand-orange font-mono font-bold focus:outline-none focus:border-brand-orange"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">ชื่อโปรโมชั่น *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="เช่น โปรเปิดตัวลด 20%"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-brand-orange"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">รูปแบบส่วนลด</label>
                  <select
                    value={form.discount_type}
                    onChange={(e) =>
                      setForm({ ...form, discount_type: e.target.value as "percent" | "fixed" })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value="percent">เปอร์เซ็นต์ (%)</option>
                    <option value="fixed">จำนวนเงิน (บาท)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    {form.discount_type === "percent" ? "ลด (%)" : "ลด (บาท)"} *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={form.discount_type === "percent" ? 100 : undefined}
                    required
                    value={form.discount_value}
                    onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-brand-emerald font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">ลดสูงสุด (บาท)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={form.discount_type === "fixed"}
                    value={form.max_discount_amount}
                    onChange={(e) => setForm({ ...form, max_discount_amount: e.target.value })}
                    placeholder="ไม่จำกัด"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">ยอดสั่งซื้อขั้นต่ำ (บาท)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.min_order_amount}
                    onChange={(e) => setForm({ ...form, min_order_amount: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">จำกัดจำนวนครั้งที่ใช้ได้</label>
                  <input
                    type="number"
                    min={1}
                    value={form.max_uses}
                    onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                    placeholder="เว้นว่าง = ไม่จำกัด"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    เริ่มใช้โค้ดได้ตั้งแต่ (ค.ศ.)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.starts_at}
                    onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                    onClick={(e) => (e.currentTarget as any).showPicker?.()}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white [color-scheme:dark] cursor-pointer focus:outline-none focus:border-brand-orange"
                  />
                  {form.starts_at && (
                    <div className="text-[10px] text-brand-emerald mt-1">
                      ตรงกับ: {formatThaiPreview(form.starts_at)} น.
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    โค้ดหมดอายุวันที่ (ค.ศ.)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                    onClick={(e) => (e.currentTarget as any).showPicker?.()}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white [color-scheme:dark] cursor-pointer focus:outline-none focus:border-brand-orange"
                  />
                  {form.expires_at && (
                    <div className="text-[10px] text-brand-emerald mt-1">
                      ตรงกับ: {formatThaiPreview(form.expires_at)} น.
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-brand-emerald/10 border border-brand-emerald/30 rounded-2xl p-3.5 space-y-2.5">
                <div className="space-y-0.5">
                  <div className="text-brand-emerald font-bold">
                    กำหนดช่วงเวลาสิทธิ์การเรียนตายตัว (ไม่บังคับ)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    สำหรับคนที่ใช้โค้ดนี้ เช่น เรียนได้ตั้งแต่ 1 – 31 ม.ค. 2027 (เว้นว่าง = นับวันตามแพ็กเกจปกติ)
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">
                      วันเริ่มสิทธิ์เรียน (ค.ศ.)
                    </label>
                    <input
                      type="datetime-local"
                      value={form.access_starts_at}
                      onChange={(e) => setForm({ ...form, access_starts_at: e.target.value })}
                      onClick={(e) => (e.currentTarget as any).showPicker?.()}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white [color-scheme:dark] cursor-pointer focus:outline-none focus:border-brand-emerald"
                    />
                    {form.access_starts_at && (
                      <div className="text-[10px] text-brand-emerald mt-1">
                        ตรงกับ: {formatThaiPreview(form.access_starts_at)} น.
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">
                      วันสิ้นสุดสิทธิ์เรียน (ค.ศ.)
                    </label>
                    <input
                      type="datetime-local"
                      value={form.access_expires_at}
                      onChange={(e) => setForm({ ...form, access_expires_at: e.target.value })}
                      onClick={(e) => (e.currentTarget as any).showPicker?.()}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white [color-scheme:dark] cursor-pointer focus:outline-none focus:border-brand-emerald"
                    />
                    {form.access_expires_at && (
                      <div className="text-[10px] text-brand-emerald mt-1">
                        ตรงกับ: {formatThaiPreview(form.access_expires_at)} น.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {packages.length > 0 && (
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 space-y-2">
                  <div className="text-slate-300 font-bold">
                    จำกัดเฉพาะบางแพ็กเกจ (ไม่ติ๊ก = ใช้ได้ทุกแพ็กเกจ)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto pr-1">
                    {packages.map((pkg) => {
                      const checked = form.applicable_package_slugs.includes(pkg.slug);
                      return (
                        <label
                          key={pkg.id}
                          className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setForm((prev) => ({
                                ...prev,
                                applicable_package_slugs: checked
                                  ? prev.applicable_package_slugs.filter((s) => s !== pkg.slug)
                                  : [...prev.applicable_package_slugs, pkg.slug],
                              }))
                            }
                            className="rounded border-slate-700 bg-slate-950 text-brand-orange"
                          />
                          <span className="truncate text-slate-200">{pkg.name}</span>
                        </label>
                      );
                    })}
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
                  <span>บันทึกโค้ดส่วนลด</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
