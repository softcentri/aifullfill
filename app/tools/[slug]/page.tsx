"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Laptop,
  Lock,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Terminal,
  Loader2,
} from "lucide-react";

interface AppDownloadLink {
  os: "Windows" | "macOS" | "Linux" | "Other";
  label: string;
  version: string;
  file_size: string;
  url: string;
}

interface AppDetail {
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
  min_version: string;
  os: string;
  file_size: string;
  badge: string;
  price?: number;
  cover_url?: string | null;
  detail_content?: string | null;
  detail_video_url?: string | null;
  detail_images?: string[];
}

function getEmbedVideoUrl(rawUrl: string): { type: "iframe" | "video"; src: string } | null {
  const url = rawUrl.trim();
  if (!url) return null;

  const ytWatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{6,})/);
  if (ytWatch?.[1]) {
    return { type: "iframe", src: `https://www.youtube.com/embed/${ytWatch[1]}` };
  }

  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo?.[1]) {
    return { type: "iframe", src: `https://player.vimeo.com/video/${vimeo[1]}` };
  }

  return { type: "video", src: url };
}

export default function ToolDetailPage() {
  const params = useParams();
  const slug = String(params?.slug || "");

  const [app, setApp] = useState<AppDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [flowPassword, setFlowPassword] = useState<{
    password: string;
    weekIdx: number;
    nextResetBkk: string;
  } | null>(null);
  const [copiedPass, setCopiedPass] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/apps").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/me/entitlements").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([appsData, ent]) => {
        const list: AppDetail[] = appsData?.apps || [];
        const found = list.find((a) => a.slug === slug);
        setApp(found || null);

        if (!found || !ent) {
          setHasAccess(false);
          return;
        }

        setIsAuthenticated(Boolean(ent.isAuthenticated));
        const isAdmin = Boolean(ent.isAdmin);
        const hasSub = Boolean(ent.hasActiveSubscription);

        if (!isAdmin && !hasSub) {
          setHasAccess(false);
          return;
        }

        const includeAllApps = isAdmin || Boolean(ent.includeAllApps);
        const allowedSlugs = new Set<string>(ent.allowedAppSlugs || []);
        const keyAllowed = Array.isArray(ent.keyAllowedTools) ? ent.keyAllowedTools : null;

        let allowed = false;
        if (!isAdmin && keyAllowed && keyAllowed.length > 0) {
          if (keyAllowed.includes("__NONE__") || !keyAllowed.includes(found.slug)) {
            allowed = false;
          } else {
            allowed = includeAllApps || (ent.legacyTierFallback ? ent.tier === "premium" || found.required_tier === "standard" : allowedSlugs.has(found.slug));
          }
        } else if (includeAllApps) {
          allowed = true;
        } else if (ent.legacyTierFallback) {
          allowed = ent.tier === "premium" || found.required_tier === "standard";
        } else {
          allowed = allowedSlugs.has(found.slug);
        }

        setHasAccess(allowed);
        if (allowed && ent.flowPassword) {
          setFlowPassword(ent.flowPassword);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-slate text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand-orange" />
          <p className="text-xs text-slate-400">กำลังโหลดข้อมูลเครื่องมือ...</p>
        </div>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="min-h-screen bg-brand-slate text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <h1 className="text-xl font-extrabold text-white">ไม่พบเครื่องมือนี้ในระบบ</h1>
          <p className="text-xs text-slate-400">เครื่องมือนี้อาจถูกปิดใช้งานชั่วคราวหรือย้ายลิงก์แล้ว</p>
          <Link
            href="/tools"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-orange text-white text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>กลับไปหน้าเครื่องมือทั้งหมด</span>
          </Link>
        </div>
      </div>
    );
  }

  const videoEmbed = app.detail_video_url ? getEmbedVideoUrl(app.detail_video_url) : null;
  const detailImages = Array.isArray(app.detail_images) ? app.detail_images : [];
  const validDownloadLinks = Array.isArray(app.download_links)
    ? app.download_links.filter((l) => l?.url && l.url !== "#")
    : [];
  const isGoogleFlow = app.slug.startsWith("flow-") || /flow\.google\.com/i.test(app.download_url || "");

  return (
    <div className="min-h-screen bg-brand-slate text-slate-100 py-10 font-sans">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Back link */}
        <div>
          <Link
            href="/tools"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>กลับไปหน้าเครื่องมือทั้งหมด</span>
          </Link>
        </div>

        {/* Hero Sale Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: 1:1 Cover */}
          <div className="md:col-span-4">
            <div className="aspect-square w-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center">
              {app.cover_url ? (
                <img src={app.cover_url} alt={app.name} className="w-full h-full object-cover" />
              ) : app.app_type === "web" ? (
                <Globe className="w-16 h-16 text-indigo-400" />
              ) : app.app_type === "desktop" ? (
                <Laptop className="w-16 h-16 text-teal-400" />
              ) : (
                <Terminal className="w-16 h-16 text-amber-400" />
              )}
            </div>
          </div>

          {/* Right: Info & Action Gate */}
          <div className="md:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                {app.category}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-brand-emerald text-slate-950">
                {app.badge || "APP"}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                  app.required_tier === "premium"
                    ? "bg-brand-orange text-white"
                    : "bg-slate-800 text-slate-200 border border-slate-700"
                }`}
              >
                {app.required_tier === "premium" ? "PREMIUM" : "STANDARD"}
              </span>
              {Number(app.price) > 0 ? (
                <span className="px-3 py-0.5 rounded-full text-xs font-extrabold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  มูลค่า ฿{Number(app.price).toLocaleString()}
                </span>
              ) : (
                <span className="px-3 py-0.5 rounded-full text-xs font-extrabold bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30">
                  รวมฟรีในแพ็กเกจสมาชิก
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {app.name}
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed">{app.description}</p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-1">
              <span>ระบบ: {app.os}</span>
              <span>•</span>
              <span className="font-mono">เวอร์ชัน: v{app.min_version}</span>
              {app.file_size && app.file_size !== "-" && (
                <>
                  <span>•</span>
                  <span>ขนาด: {app.file_size}</span>
                </>
              )}
            </div>

            {/* GATED ACTION BOX */}
            <div className="pt-4 border-t border-slate-800">
              {hasAccess ? (
                <div className="bg-brand-emerald/10 border border-brand-emerald/30 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-brand-emerald">
                    <ShieldCheck className="w-4 h-4" />
                    <span>คุณมีสิทธิ์ใช้งานเครื่องมือนี้แล้ว</span>
                  </div>

                  {app.app_type === "web" ? (
                    <div className="space-y-3">
                      {isGoogleFlow && flowPassword && (
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-indigo-500/40 rounded-xl p-3">
                          <div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1">
                              <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                              <span>รหัสผ่านปลดล็อกประจำสัปดาห์ (รีเซ็ต: {flowPassword.nextResetBkk})</span>
                            </div>
                            <div className="font-mono font-black text-base tracking-widest text-brand-emerald mt-0.5">
                              {flowPassword.password}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(flowPassword.password);
                              setCopiedPass(true);
                              setTimeout(() => setCopiedPass(false), 2000);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            {copiedPass ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedPass ? "คัดลอกแล้ว" : "คัดลอกรหัส"}</span>
                          </button>
                        </div>
                      )}

                      {app.download_url && app.download_url !== "#" && (
                        <a
                          href={app.download_url}
                          target={/^https?:\/\//i.test(app.download_url) ? "_blank" : undefined}
                          rel={/^https?:\/\//i.test(app.download_url) ? "noreferrer" : undefined}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg"
                        >
                          <span>เปิดใช้งาน {app.name}</span>
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {validDownloadLinks.length > 0 ? (
                        validDownloadLinks.map((dl, idx) => (
                          <a
                            key={idx}
                            href={dl.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-emerald hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                          >
                            <Download className="w-4 h-4" />
                            <span>ดาวน์โหลด ({dl.label || dl.os})</span>
                          </a>
                        ))
                      ) : app.download_url && app.download_url !== "#" ? (
                        <a
                          href={app.download_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-emerald hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                        >
                          <Download className="w-4 h-4" />
                          <span>ดาวน์โหลดโปรแกรม</span>
                        </a>
                      ) : null}

                      <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                      >
                        <KeyRound className="w-4 h-4 text-brand-orange" />
                        <span>รับ API Key ใน Dashboard</span>
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-brand-orange/15 text-brand-orange flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">
                        เฉพาะสมาชิกที่มีสิทธิ์แพ็กเกจนี้เท่านั้น
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        สมัครสมาชิกเพื่อปลดล็อกลิงก์ดาวน์โหลด รหัสผ่านเข้าใช้งาน และ API Key ทันที
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href="/pricing"
                      className="px-4 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-brand-orange/20"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>สมัครแพ็กเกจปลดล็อก</span>
                    </Link>
                    {!isAuthenticated && (
                      <Link
                        href="/login"
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
                      >
                        เข้าสู่ระบบ
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Video Demo Section */}
        {videoEmbed && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <PlayCircle className="w-5 h-5 text-brand-orange" />
              <span>วิดีโอแนะนำ & สาธิตการใช้งาน</span>
            </h2>
            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-slate-800">
              {videoEmbed.type === "iframe" ? (
                <iframe
                  src={videoEmbed.src}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video src={videoEmbed.src} controls className="w-full h-full object-contain" />
              )}
            </div>
          </div>
        )}

        {/* Detail Images Gallery */}
        {detailImages.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-white">ภาพตัวอย่างผลงาน & หน้าจอใช้งาน</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {detailImages.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 hover:border-brand-orange/50 transition-all text-left group"
                >
                  <img
                    src={imgUrl}
                    alt={`${app.name} screenshot ${idx + 1}`}
                    className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Rich Detail Content */}
        {(app.detail_content || app.release_notes) && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6">
            {app.detail_content && (
              <div className="space-y-3">
                <h2 className="text-lg font-extrabold text-white">รายละเอียดและความสามารถ</h2>
                <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {app.detail_content}
                </div>
              </div>
            )}

            {app.release_notes && (
              <div className="space-y-2 pt-4 border-t border-slate-800">
                <h3 className="text-sm font-bold text-brand-emerald">
                  บันทึกการอัปเดตเวอร์ชัน (v{app.min_version})
                </h3>
                <p className="text-xs text-slate-400 whitespace-pre-line">{app.release_notes}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {activeImage && (
        <div
          onClick={() => setActiveImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <img
            src={activeImage}
            alt="Preview"
            className="max-w-4xl w-full max-h-[85vh] object-contain rounded-2xl"
          />
        </div>
      )}
    </div>
  );
}
