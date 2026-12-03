"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Wrench, 
  Search, 
  Sparkles, 
  Download, 
  ExternalLink, 
  Laptop, 
  Globe, 
  Layers, 
  Bot, 
  Copy, 
  Check, 
  CheckCircle2, 
  ArrowRight,
  Video,
  FileText,
  Palette,
  Briefcase,
  Terminal,
  Zap,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Lock
} from "lucide-react";

interface ToolDownloadLink {
  os: "Windows" | "macOS" | "Linux" | "Other";
  label: string;
  version: string;
  file_size: string;
  url: string;
}

interface DesktopTool {
  id: string;
  slug?: string;
  name: string;
  category: string;
  description: string;
  releaseNotes?: string;
  version: string;
  os: string;
  fileSize: string;
  downloadUrl?: string;
  downloadLinks?: ToolDownloadLink[];
  badge?: string;
  requiredTier: "standard" | "premium";
  price?: number;
  coverUrl?: string | null;
  hasAccess?: boolean;
}

interface WebAppItem {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
  badge: string;
  requiredTier: "standard" | "premium";
  price?: number;
  coverUrl?: string | null;
  hasAccess?: boolean;
}

interface AiGemItem {
  id: string;
  title: string;
  group: "video" | "content" | "design" | "marketing" | "dev";
  groupLabel: string;
  description: string;
  systemPrompt: string;
  targetModel: string;
  requiredTier: "standard" | "premium";
  hasAccess?: boolean;
}

const AI_GEMS: AiGemItem[] = [
  // Video Group
  {
    id: "gem-1",
    title: "AI Video Hook & 3-Act Scriptwriter",
    group: "video",
    groupLabel: "🎬 AI for Video",
    description: "คิดท่อนฮุกเปิดคลิป 3 วินาทีแรกที่หยุดคนดู พร้อมโครงสร้างเนื้อหา 3 องก์สำหรับคลิปสั้น",
    targetModel: "ChatGPT / Claude",
    requiredTier: "standard",
    systemPrompt: `คุณคือผู้เชี่ยวชาญด้าน Viral Short-form Video (TikTok & YouTube Shorts) ที่มีประสบการณ์ยอดวิวรวมกว่า 100 ล้านครั้ง
หน้าที่ของคุณ:
1. วิเคราะห์หัวข้อที่ผู้ใช้กำหนด
2. สร้าง "Hook 3 วินาทีแรก" 5 แบบที่ใช้เทคนิค Negative Bias, Open Loop, และ Curiosity Gap
3. เขียนสคริปต์ความยาว 45-60 วินาทีที่มีโครงสร้าง Hook -> Agitate -> Solution -> CTA ชัดเจน
4. กำกับฉาก (Visual Direction) สำหรับตัดต่อในแต่ละท่อน`,
  },
  {
    id: "gem-2",
    title: "Avatar Studio & Lip-Sync Director",
    group: "video",
    groupLabel: "🎬 AI for Video",
    description: "ออกแบบบทบรรยายและคำสั่งควบคุมอารมณ์ใบหน้าสำหรับโมเดล AI Avatar เช่น HeyGen หรือ Hedra",
    targetModel: "ChatGPT / Claude",
    requiredTier: "standard",
    systemPrompt: `คุณคือผู้กำกับ AI Avatar ทำหน้าที่แปลงข้อความธรรมดาให้กลายเป็นสคริปต์สำหรับ AI Talking Head โดยใส่แท็กควบคุมจังหวะการหายใจ การเน้นเสียง และอารมณ์ของสีหน้าอย่างเป็นธรรมชาติ`,
  },

  // Content Group
  {
    id: "gem-3",
    title: "Viral Storyteller & Narrative Architect",
    group: "content",
    groupLabel: "✍️ Content Creation",
    description: "เปลี่ยนบทเรียนหรือความรู้ทางเทคนิค ให้กลายเป็นเรื่องเล่าที่เข้าใจง่ายและน่าติดตาม",
    targetModel: "Claude 3.5 Sonnet",
    requiredTier: "standard",
    systemPrompt: `คุณคือนักเล่าเรื่องชั้นครู (Storytelling Master) แปลงข้อมูลที่ซับซ้อนให้กลายเป็นเรื่องเล่าที่มีตัวละคร ความขัดแย้ง และจุดเปลี่ยน (Hero's Journey) ที่ผู้อ่านวางไม่ลง`,
  },
  {
    id: "gem-4",
    title: "Long-form to 10 Social Posts Repurposer",
    group: "content",
    groupLabel: "✍️ Content Creation",
    description: "นำบทความยาว 1 ชิ้น มาแยกย่อยเป็นโพสต์ Facebook, X (Twitter) Threads, และ Carousel Slide",
    targetModel: "ChatGPT / Claude",
    requiredTier: "standard",
    systemPrompt: `นำเนื้อหายาวที่ได้รับ มาแปลงเป็น 10 Micro-contents: 3 Facebook Posts, 3 Twitter Threads, 2 Carousel Slides, และ 2 Short Quotes ที่พร้อมโพสต์ทันที`,
  },

  // Design Group
  {
    id: "gem-5",
    title: "Midjourney v6.1 Ultra-Photorealistic Prompt",
    group: "design",
    groupLabel: "🎨 Visual & Design",
    description: "สูตรคำสั่งเจนภาพถ่ายบุคคล สินค้า และทัศนียภาพที่สมจริงระดับกล้องฟูลเฟรม 85mm f/1.4",
    targetModel: "Midjourney / ChatGPT",
    requiredTier: "standard",
    systemPrompt: `สร้าง Prompt ภาษาอังกฤษสำหรับ Midjourney v6.1 ที่ระบุ: Subject, Cinematic Lighting, Camera Angle, Lens & Aperture, Color Grading, และพารามิเตอร์ --ar 16:9 --v 6.1 --style raw ครบถ้วน`,
  },

  // Marketing Group
  {
    id: "gem-6",
    title: "High-Converting Facebook Ad Copywriter",
    group: "marketing",
    groupLabel: "💼 Business & Marketing",
    description: "เขียนคำโฆษณายิงแอดแบบ Direct Response ที่เน้นแก้ Pain Point และกระตุ้นยอดขายทันที",
    targetModel: "ChatGPT / Claude",
    requiredTier: "standard",
    systemPrompt: `เขียน Ad Copy สำหรับ Facebook Ads 3 รูปแบบ: แบบสั้น (Short Punchy), แบบกลาง (Story-based), และแบบยาว (Pain-Point Deep Dive) พร้อมพาดหัวที่หยุดนิ้วโป้ง`,
  },

  // Dev Group
  {
    id: "gem-7",
    title: "Fullstack Architecture & MCP Code Generator",
    group: "dev",
    groupLabel: "⚡ Dev & Automation",
    description: "ออกแบบสถาปัตยกรรมซอฟต์แวร์ เขียนโค้ด API และสร้างเซิร์ฟเวอร์ MCP ตามมาตรฐาน Model Context Protocol",
    targetModel: "Claude 3.7 Sonnet / Cursor",
    requiredTier: "premium",
    systemPrompt: `คุณคือ Principal Software Architect เชี่ยวชาญ Next.js, Supabase, และ Model Context Protocol (MCP) หน้าที่ของคุณคือสร้างโค้ดที่ Type-safe, สะอาด, ไม่เกิด N+1 Query และมี Security Definer ชัดเจน`,
  },
];

export default function ToolsPage() {
  const [activeTab, setActiveTab] = useState<"all" | "desktop" | "web" | "gems">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGem, setSelectedGem] = useState<AiGemItem | null>(null);
  const [selectedDesktopTool, setSelectedDesktopTool] = useState<DesktopTool | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [desktopTools, setDesktopTools] = useState<DesktopTool[]>([]);
  const [webApps, setWebApps] = useState<WebAppItem[]>([]);
  const [allowedGems, setAllowedGems] = useState<AiGemItem[]>([]);
  const [loadingTools, setLoadingTools] = useState(true);
  const [hasPackageAccess, setHasPackageAccess] = useState(false);
  const [flowPassword, setFlowPassword] = useState<{
    password: string;
    weekIdx: number;
    nextResetBkk: string;
  } | null>(null);
  const [copiedFlowPass, setCopiedFlowPass] = useState(false);

  // ดึงข้อมูล App และสิทธิ์แพ็กเกจของผู้ใช้ เพื่อแสดงเฉพาะโปรแกรม/เครื่องมือตามสิทธิ์ใน Package เท่านั้น
  useEffect(() => {
    Promise.all([
      fetch("/api/admin/apps").then((res) => (res.ok ? res.json() : null)),
      fetch("/api/me/entitlements").then((res) => (res.ok ? res.json() : null)),
    ])
      .then(([data, ent]) => {
        const isAdmin = Boolean(ent?.isAdmin);
        const hasSub = Boolean(ent?.hasActiveSubscription);
        setHasPackageAccess(isAdmin || hasSub);
        setFlowPassword((isAdmin || hasSub) && ent?.flowPassword ? ent.flowPassword : null);

        const dbApps = data && Array.isArray(data.apps) ? data.apps : [];
        const includeAllApps = isAdmin || Boolean(ent?.includeAllApps);
        const allowedSlugs = new Set<string>(ent?.allowedAppSlugs || []);
        const keyAllowed = Array.isArray(ent?.keyAllowedTools) ? ent.keyAllowedTools : null;

        const isAppAllowed = (slug: string, reqTier: string) => {
          if (!isAdmin && !hasSub) return false;
          // ตรวจสอบการจำกัดรายคีย์ (ถ้ามี)
          if (!isAdmin && keyAllowed && keyAllowed.length > 0) {
            if (keyAllowed.includes("__NONE__") || !keyAllowed.includes(slug)) return false;
          }
          if (includeAllApps) return true;
          if (ent?.legacyTierFallback) {
            return ent.tier === "premium" || reqTier === "standard";
          }
          return allowedSlugs.has(slug);
        };

        // ดึง Desktop Apps จากฐานข้อมูลจริงทั้งหมด (แสดงเป็น Sale Page และเช็คสิทธิ์รายตัว)
        const desktopFromDb: DesktopTool[] = dbApps
          .filter((a: any) => a.app_type === "desktop")
          .map((a: any) => ({
            id: a.slug,
            slug: a.slug,
            name: a.name,
            category: a.category || "AI Video Studio",
            description: a.description || "",
            releaseNotes: a.release_notes || "",
            version: a.min_version || "v1.0.0",
            os: a.os || "Windows / Mac",
            fileSize: a.file_size || "-",
            downloadUrl: a.download_url || "#",
            downloadLinks: Array.isArray(a.download_links) ? a.download_links : [],
            badge: a.badge || "APP",
            requiredTier: a.required_tier || "standard",
            price: Number(a.price) || 0,
            coverUrl: a.cover_url || null,
            hasAccess: isAppAllowed(a.slug, a.required_tier || "standard"),
          }));

        setDesktopTools(desktopFromDb);

        // ดึง Web Apps จากฐานข้อมูลจริงทั้งหมด (แสดงเป็น Sale Page และเช็คสิทธิ์รายตัว)
        const webFromDb: WebAppItem[] = dbApps
          .filter((a: any) => a.app_type === "web")
          .map((a: any) => ({
            id: a.slug,
            name: a.name,
            category: a.category || "Cloud App",
            description: a.description || "",
            url: a.download_url || "#",
            badge: a.badge || "APP",
            requiredTier: a.required_tier || "standard",
            price: Number(a.price) || 0,
            coverUrl: a.cover_url || null,
            hasAccess: isAppAllowed(a.slug, a.required_tier || "standard"),
          }));

        setWebApps(webFromDb);

        // แสดง AI Gems ทั้งหมดเป็น Sale Page และระบุสถานะสิทธิ์รายตัว
        const extraTools: string[] = Array.isArray(ent?.extraTools) ? ent.extraTools : [];
        const canProGems = isAdmin || (hasSub && extraTools.includes("ai_gems_pro"));
        const canBasicGems = canProGems || (hasSub && extraTools.includes("ai_gems_basic"));
        setAllowedGems(
          AI_GEMS.map((g) => ({
            ...g,
            hasAccess: canProGems || (canBasicGems && g.requiredTier === "standard"),
          }))
        );
      })
      .catch(() => {})
      .finally(() => setLoadingTools(false));
  }, []);

  // การกรองข้อมูล
  const filteredDesktop = desktopTools.filter((t) =>
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredWeb = webApps.filter((w) =>
    w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredGems = allowedGems.filter((g) =>
    g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.groupLabel.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalCount = desktopTools.length + webApps.length + allowedGems.length;

  const handleCopyPrompt = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  return (
    <div className="bg-brand-slate text-slate-100 min-h-screen py-10 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">

        {/* =========================================================================
            HEADER BANNER (ถอดแบบจากภาพต้นแบบ "ศูนย์รวมเครื่องมือทั้งหมด")
        ========================================================================= */}
        <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-brand-slate rounded-3xl p-8 sm:p-10 text-white shadow-xl relative overflow-hidden border border-slate-800 tactile-card">
          <div className="absolute right-0 top-0 w-96 h-96 bg-brand-emerald/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute left-1/3 bottom-0 w-80 h-80 bg-brand-orange/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold uppercase tracking-wider border border-teal-500/30">
              <Wrench className="w-4 h-4 text-brand-emerald" />
              <span>ศูนย์รวมเครื่องมือและทรัพยากร AI</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
              ศูนย์รวมเครื่องมือทั้งหมด <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-orange via-amber-300 to-brand-emerald">
                โปรแกรมสำเร็จรูป • แอปออนไลน์ • AI Gems
              </span>
            </h1>

            <p className="text-slate-300 text-sm sm:text-base font-light leading-relaxed">
              เครื่องมือทุ่นแรงที่คัดสรรมาเพื่อช่วยให้คุณประหยัดเวลา ไม่ต้องเริ่มต้นจากศูนย์ มีทั้งโปรแกรมรันในเครื่อง, เว็บแอปบนคลาวด์ และคลัง System Prompt ระดับเซียน
            </p>

            <div className="flex flex-wrap gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald" /> ปลดล็อกฟรีในสิทธิ์บุฟเฟต์
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald" /> อัปเดตเวอร์ชันใหม่ต่อเนื่อง
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald" /> ใช้งานได้ไม่จำกัดจำนวนครั้ง
              </span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            SEARCH & CATEGORY TABS (ถอดแบบจากภาพต้นแบบแท็บกลมมน)
        ========================================================================= */}
        <div className="bg-slate-900 rounded-2xl p-4 sm:p-6 border border-slate-800 shadow-sm tactile-card space-y-4">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            
            {/* Search Box */}
            <div className="relative w-full md:w-96">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อโปรแกรม, เครื่องมือ, AI Prompt..."
                className="w-full pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 bg-slate-950 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-emerald/30 focus:border-brand-emerald transition-all"
              />
            </div>

            {/* Main Tabs (Pill Tabs) */}
            <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              <button
                onClick={() => setActiveTab("all")}
                className={`px-4 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap ${
                  activeTab === "all"
                    ? "bg-white text-slate-950 shadow"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                ทั้งหมด ({totalCount})
              </button>
              <button
                onClick={() => setActiveTab("desktop")}
                className={`px-4 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === "desktop"
                    ? "bg-brand-emerald text-slate-950 shadow shadow-brand-emerald/20"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
                โปรแกรมสำเร็จรูป ({desktopTools.length})
              </button>
              <button
                onClick={() => setActiveTab("web")}
                className={`px-4 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === "web"
                    ? "bg-indigo-600 text-white shadow shadow-indigo-600/20"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                แอปออนไลน์ ({webApps.length})
              </button>
              <button
                onClick={() => setActiveTab("gems")}
                className={`px-4 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === "gems"
                    ? "bg-brand-orange text-white shadow shadow-brand-orange/20"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                AI Gems ({allowedGems.length})
              </button>
            </div>
          </div>
        </div>

        {/* =========================================================================
            SECTION 1: โปรแกรมสำเร็จรูป (DESKTOP TOOLS)
        ========================================================================= */}
        {(activeTab === "all" || activeTab === "desktop") && filteredDesktop.length > 0 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-500 text-slate-950 flex items-center justify-center shadow-sm">
                  <Laptop className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                    โปรแกรมสำเร็จรูป (Desktop Software)
                    <span className="text-xs px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30 font-bold">
                      {filteredDesktop.length} โปรแกรม
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400">ติดตั้งรันบนเครื่องคอมพิวเตอร์ของคุณ ประมวลผลเร็วด้วยการ์ดจอ ปลอดภัย ข้อมูลไม่หลุด</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredDesktop.map((tool) => {
                const isPremium = tool.requiredTier === "premium";

                return (
                  <div
                    key={tool.id}
                    className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden hover:shadow-xl hover:border-brand-emerald/40 transition-all flex flex-col justify-between group tactile-card"
                  >
                    {tool.coverUrl && (
                      <Link
                        href={`/tools/${tool.slug || tool.id}`}
                        className="aspect-square w-full overflow-hidden bg-slate-950 border-b border-slate-800 block"
                      >
                        <img
                          src={tool.coverUrl}
                          alt={tool.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </Link>
                    )}
                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                          {tool.category}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {Number(tool.price) > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              ฿{Number(tool.price).toLocaleString()}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              isPremium
                                ? "bg-brand-orange text-white"
                                : "bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30"
                            }`}
                          >
                            {isPremium ? "PREMIUM" : "STANDARD"}
                          </span>
                        </div>
                      </div>

                      <h3 className="font-bold text-sm text-white group-hover:text-brand-emerald transition-colors line-clamp-1">
                        {tool.name}
                      </h3>

                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                        {tool.description}
                      </p>

                      <div className="pt-2 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{tool.os}</span>
                        <span className="font-mono">{tool.version} • {tool.fileSize}</span>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between gap-2">
                      <Link
                        href={`/tools/${tool.slug || tool.id}`}
                        className="text-xs font-semibold text-slate-300 hover:text-white underline decoration-dotted"
                      >
                        ดูรายละเอียด →
                      </Link>

                      {tool.hasAccess ? (
                        <button
                          onClick={() => {
                            setSelectedDesktopTool(tool);
                            const hasMultiLinks =
                              Array.isArray(tool.downloadLinks) && tool.downloadLinks.length > 1;
                            if (!hasMultiLinks && tool.downloadUrl && tool.downloadUrl !== "#") {
                              window.open(tool.downloadUrl, "_blank", "noopener,noreferrer");
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-950 bg-brand-emerald hover:bg-emerald-400 transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            {tool.downloadLinks && tool.downloadLinks.length > 1
                              ? "เลือก OS ดาวน์โหลด"
                              : "ดาวน์โหลด .zip"}
                          </span>
                        </button>
                      ) : (
                        <Link
                          href="/pricing"
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-brand-orange hover:bg-brand-orange-hover transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>เฉพาะสมาชิก</span>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================================
            SECTION 2: แอปออนไลน์ (WEB APPS)
        ========================================================================= */}
        {(activeTab === "all" || activeTab === "web") && filteredWeb.length > 0 && (
          <div className="space-y-6 pt-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                    แอปออนไลน์ (Cloud & Web Apps)
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-bold">
                      {filteredWeb.length} แอป
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400">เปิดใช้งานผ่านเบราว์เซอร์ได้ทันที ไม่ต้องติดตั้งโปรแกรม รองรับทั้งบนมือถือและคอมพิวเตอร์</p>
                </div>
              </div>
            </div>

            {/* รหัสผ่านหมุนเวียนรายสัปดาห์สำหรับแอป Google Flow (แสดงเฉพาะสมาชิกที่มีสิทธิ์ Active ใน Flow Apps) */}
            {hasPackageAccess &&
              flowPassword &&
              filteredWeb.some(
                (w) => w.hasAccess && (w.id.startsWith("flow-") || /flow\.google\.com/i.test(w.url))
              ) && (
              <div className="bg-gradient-to-r from-indigo-950/90 via-slate-900 to-slate-900 border border-indigo-500/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      <KeyRound className="w-3 h-3" />
                      Google Flow Weekly Password
                    </span>
                    <span className="text-[11px] text-slate-400">
                      รีเซ็ตทุกวันจันทร์ 00:00 น. (รอบถัดไป: {flowPassword.nextResetBkk})
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    คัดลอกรหัสผ่านประจำสัปดาห์นี้ไปกรอกเพื่อปลดล็อกแอป Google Flow ทั้ง 5 ตัวได้ทันที
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="px-4 py-2 rounded-xl bg-slate-950 border border-indigo-500/40 font-mono font-black text-base tracking-widest text-brand-emerald select-all">
                    {flowPassword.password}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(flowPassword.password);
                      setCopiedFlowPass(true);
                      setTimeout(() => setCopiedFlowPass(false), 2000);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    {copiedFlowPass ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-brand-emerald" />
                        <span>คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>คัดลอกรหัส</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredWeb.map((app) => (
                <div
                  key={app.id}
                  className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 hover:shadow-lg hover:border-indigo-400 transition-all flex flex-col justify-between group tactile-card"
                >
                  {app.coverUrl && (
                    <Link
                      href={`/tools/${app.id}`}
                      className="aspect-square w-full overflow-hidden bg-slate-950 border-b border-slate-800 block"
                    >
                      <img
                        src={app.coverUrl}
                        alt={app.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </Link>
                  )}
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                        {app.category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {Number(app.price) > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            ฿{Number(app.price).toLocaleString()}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-brand-emerald text-slate-950">
                          {app.badge}
                        </span>
                      </div>
                    </div>

                    <h3 className="font-bold text-sm text-white group-hover:text-indigo-400 transition-colors">
                      {app.name}
                    </h3>

                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                      {app.description}
                    </p>
                  </div>

                  <div className="px-5 pb-5 pt-4 border-t border-slate-800 space-y-2">
                    {app.hasAccess &&
                      flowPassword &&
                      (app.id.startsWith("flow-") || /flow\.google\.com/i.test(app.url)) && (
                        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-indigo-500/30 text-[11px]">
                          <span className="text-slate-400">รหัสปลดล็อก:</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(flowPassword.password);
                              setCopiedFlowPass(true);
                              setTimeout(() => setCopiedFlowPass(false), 2000);
                            }}
                            className="font-mono font-extrabold text-brand-emerald hover:text-emerald-300 flex items-center gap-1"
                            title="คลิกเพื่อคัดลอกรหัส"
                          >
                            <span>{flowPassword.password}</span>
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/tools/${app.id}`}
                        className="py-2 px-3 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors shrink-0"
                      >
                        รายละเอียด
                      </Link>

                      {app.hasAccess ? (
                        <button
                          onClick={() => {
                            if (app.url && app.url !== "#") {
                              if (/^https?:\/\//i.test(app.url)) {
                                window.open(app.url, "_blank", "noopener,noreferrer");
                              } else {
                                window.location.href = app.url;
                              }
                            } else {
                              alert(`กำลังเปิดเข้าสู่ระบบ ${app.name} ผ่าน SSO...`);
                            }
                          }}
                          className="flex-1 py-2 rounded-xl text-xs font-bold text-indigo-300 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 transition-colors flex items-center justify-center gap-1.5"
                        >
                          <span>เปิดใช้งาน</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <Link
                          href="/pricing"
                          className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-brand-orange hover:bg-brand-orange-hover transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>เฉพาะสมาชิก</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =========================================================================
            SECTION 3: คลัง AI GEMS & PROMPTS (สไตล์แบ่งกลุ่มสายงาน)
        ========================================================================= */}
        {(activeTab === "all" || activeTab === "gems") && filteredGems.length > 0 && (
          <div className="space-y-6 pt-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-orange to-amber-500 text-white flex items-center justify-center shadow-sm">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                    คลัง AI Gems & Custom System Prompts
                    <span className="text-xs px-2 py-0.5 rounded-full bg-brand-orange/15 text-brand-orange font-bold">
                      {filteredGems.length} Gems
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400">รวมคำสั่ง System Prompt เฉพาะทางสำหรับใส่ใน ChatGPT, Claude หรือ Custom GPTs ให้ตอบคมระดับมืออาชีพ</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredGems.map((gem) => (
                <div
                  key={gem.id}
                  className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden hover:shadow-xl hover:border-brand-orange/50 transition-all flex flex-col justify-between group tactile-card"
                >
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-300">
                        {gem.groupLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                        {gem.targetModel}
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-white group-hover:text-brand-orange transition-colors">
                      {gem.title}
                    </h3>

                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                      {gem.description}
                    </p>
                  </div>

                  <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">
                      {gem.hasAccess ? "Prompt พร้อมใช้" : "เฉพาะสมาชิก"}
                    </span>
                    {gem.hasAccess ? (
                      <button
                        onClick={() => setSelectedGem(gem)}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-brand-orange to-amber-500 hover:from-brand-orange-hover hover:to-amber-600 transition-all flex items-center gap-1.5 shadow-sm"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>เปิดดู Gem & คัดลอก</span>
                      </button>
                    ) : (
                      <Link
                        href="/pricing"
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-all flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5 text-brand-orange" />
                        <span>สมัครเพื่อปลดล็อก</span>
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loadingTools && !hasPackageAccess && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 text-center space-y-4">
            <ShieldCheck className="w-10 h-10 text-brand-orange mx-auto" />
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-white">
                โปรแกรมและเครื่องมือจะแสดงตามสิทธิ์ในแพ็กเกจของคุณ
              </h3>
              <p className="text-xs text-slate-400">
                กรุณาเข้าสู่ระบบด้วยบัญชีที่มีแพ็กเกจ หรือเลือกสมัครแพ็กเกจเพื่อปลดล็อกโปรแกรมและเครื่องมือ AI
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Link
                href="/pricing"
                className="px-5 py-2.5 rounded-full bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold transition-all"
              >
                เลือกแพ็กเกจสมาชิก
              </Link>
              <Link
                href="/login"
                className="px-5 py-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all"
              >
                เข้าสู่ระบบ
              </Link>
            </div>
          </div>
        )}

        {/* Modal แสดง System Prompt และปุ่ม Copy 1-Click */}
        {selectedGem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl relative tactile-card">
              
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-brand-orange uppercase tracking-wider">
                    {selectedGem.groupLabel}
                  </span>
                  <h3 className="text-lg font-bold text-white mt-1">
                    {selectedGem.title}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedGem(null)}
                  className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {selectedGem.description}
              </p>

              {/* Box Code */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>System Prompt (ก๊อปปี้ไปวางใน ChatGPT / Claude ได้ทันที):</span>
                  <span className="font-mono text-[10px] text-brand-emerald">
                    แนะนำใช้กับ {selectedGem.targetModel}
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-slate-950 text-slate-200 font-mono text-xs max-h-56 overflow-y-auto leading-relaxed border border-slate-800">
                  <pre className="whitespace-pre-wrap font-sans text-xs">{selectedGem.systemPrompt}</pre>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => handleCopyPrompt(selectedGem.systemPrompt)}
                  className="flex-1 py-3 px-4 rounded-xl text-center text-xs font-bold text-slate-950 bg-brand-emerald hover:bg-emerald-400 transition-colors flex items-center justify-center gap-2 shadow"
                >
                  {copiedPrompt ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedPrompt ? "คัดลอก Prompt เรียบร้อยแล้ว!" : "คัดลอก System Prompt"}</span>
                </button>

                <button
                  onClick={() => setSelectedGem(null)}
                  className="py-3 px-4 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors"
                >
                  ปิดหน้าต่าง
                </button>
              </div>

            </div>
          </div>
        )}

        {/* Modal ดาวน์โหลดและคู่มือยืนยันสิทธิ์ด้วย API Key (สำหรับ MovieStudio Portable & Desktop Apps) */}
        {selectedDesktopTool && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl relative tactile-card">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-brand-emerald uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Desktop Portable & License Guide</span>
                  </span>
                  <h3 className="text-lg font-bold text-white mt-1">
                    {selectedDesktopTool.name}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {selectedDesktopTool.version} • {selectedDesktopTool.os}
                    {selectedDesktopTool.slug && (
                      <>
                        {" "}• รหัสแอป: <code className="text-brand-orange font-mono">{selectedDesktopTool.slug}</code>
                      </>
                    )}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedDesktopTool(null)}
                  className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              {/* แสดง Release Notes / Changelog หากมี */}
              {selectedDesktopTool.releaseNotes && (
                <div className="bg-brand-orange/10 border border-brand-orange/30 rounded-2xl p-3.5 space-y-1 text-xs">
                  <div className="font-bold text-brand-orange flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>มีอะไรใหม่ในเวอร์ชัน {selectedDesktopTool.version}</span>
                  </div>
                  <p className="text-slate-200 whitespace-pre-line leading-relaxed text-[11px]">
                    {selectedDesktopTool.releaseNotes}
                  </p>
                </div>
              )}

              {/* รายการปุ่มดาวน์โหลดแยกตาม OS / เวอร์ชัน (Windows, macOS, Linux) */}
              {Array.isArray(selectedDesktopTool.downloadLinks) &&
                selectedDesktopTool.downloadLinks.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300">
                      เลือกระบบปฏิบัติการ / เวอร์ชันที่ต้องการดาวน์โหลด:
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {selectedDesktopTool.downloadLinks.map((dl, idx) => {
                        const hasUrl = dl.url && dl.url !== "#";
                        return (
                          <div
                            key={idx}
                            className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-500/15 text-teal-300 border border-teal-500/30">
                                  {dl.os}
                                </span>
                                <span className="font-bold text-white text-xs truncate">
                                  {dl.label}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                เวอร์ชัน {dl.version || selectedDesktopTool.version} • ขนาดไฟล์{" "}
                                {dl.file_size || selectedDesktopTool.fileSize}
                              </div>
                            </div>

                            {hasUrl ? (
                              <a
                                href={dl.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-950 bg-brand-emerald hover:bg-emerald-400 transition-colors flex items-center gap-1.5 shrink-0 shadow"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>ดาวน์โหลด ({dl.os})</span>
                              </a>
                            ) : (
                              <span className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-800 text-slate-400 shrink-0">
                                เร็วๆ นี้
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs text-slate-300">
                <div className="font-bold text-white flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-brand-orange" />
                  <span>ขั้นตอนการติดตั้งและยืนยันสิทธิ์การใช้งาน (License & Device Lock)</span>
                </div>
                <ol className="list-decimal list-inside space-y-2 text-slate-300 leading-relaxed">
                  <li>
                    ดาวน์โหลดไฟล์ <strong className="text-white">.zip</strong> และแตกไฟล์ลงบนเครื่องคอมพิวเตอร์ของคุณ
                  </li>
                  <li>
                    ไปที่หน้า{" "}
                    <Link href="/dashboard" className="text-brand-emerald font-bold underline">
                      แดชบอร์ดสมาชิก (/dashboard)
                    </Link>{" "}
                    เพื่อคัดลอก <code className="text-brand-orange font-mono font-bold">AIFULLFILL_API_KEY</code> ของคุณ
                  </li>
                  <li>
                    เปิดโปรแกรมครั้งแรกแล้ววาง <strong className="text-white">API Key</strong> ระบบจะตรวจสอบสิทธิ์กับ{" "}
                    <code className="text-slate-400 font-mono">aifullfill.com</code> และผูกเครื่องอัตโนมัติ (รองรับ Offline Cache 12 ชั่วโมง)
                  </li>
                  <li>
                    หากต้องการย้ายเครื่องคอมพิวเตอร์ สามารถกดปุ่ม{" "}
                    <strong className="text-rose-400">รีเซ็ตอุปกรณ์ (Reset Devices)</strong> ได้เองตลอดเวลาที่หน้า{" "}
                    <Link href="/dashboard" className="text-brand-emerald underline">
                      /dashboard
                    </Link>
                  </li>
                </ol>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                {selectedDesktopTool.downloadUrl && selectedDesktopTool.downloadUrl !== "#" ? (
                  <a
                    href={selectedDesktopTool.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:flex-1 py-3 px-4 rounded-xl text-center text-xs font-bold text-slate-950 bg-brand-emerald hover:bg-emerald-400 transition-colors flex items-center justify-center gap-2 shadow"
                  >
                    <Download className="w-4 h-4" />
                    <span>ดาวน์โหลดไฟล์ .zip อีกครั้ง</span>
                  </a>
                ) : (
                  <Link
                    href="/dashboard"
                    className="w-full sm:flex-1 py-3 px-4 rounded-xl text-center text-xs font-bold text-slate-950 bg-brand-emerald hover:bg-emerald-400 transition-colors flex items-center justify-center gap-2 shadow"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>ไปหน้า Dashboard เพื่อรับ API Key</span>
                  </Link>
                )}

                <Link
                  href="/dashboard"
                  className="w-full sm:w-auto py-3 px-4 rounded-xl text-xs font-bold text-brand-orange bg-brand-orange/15 hover:bg-brand-orange/25 border border-brand-orange/30 transition-colors flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>จัดการคีย์ & รีเซ็ตเครื่อง</span>
                </Link>

                <button
                  onClick={() => setSelectedDesktopTool(null)}
                  className="w-full sm:w-auto py-3 px-4 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors"
                >
                  ปิด
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
