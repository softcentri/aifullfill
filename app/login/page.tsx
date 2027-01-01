"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { 
  Sparkles, 
  Lock, 
  Mail, 
  User, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  Eye, 
  EyeOff,
  ShieldCheck,
  Loader2
} from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || searchParams.get("redirect") || "/dashboard";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const urlError = searchParams.get("error");
  const urlErrorDesc = searchParams.get("error_description");
  const [errorMessage, setErrorMessage] = useState<string | null>(
    urlError
      ? urlErrorDesc
        ? `ไม่สามารถยืนยันตัวตนได้: ${urlErrorDesc}`
        : "ลิงก์ยืนยันตัวตนหรือลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้อง หรือหมดอายุแล้ว กรุณาลองใหม่อีกครั้ง"
      : null
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [showResend, setShowResend] = useState(false);
  const [resending, setResending] = useState(false);

  const supabase = createClient();

  // ดำเนินการเข้าสู่ระบบ
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowResend(false);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          setErrorMessage("อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง");
        } else if (error.message.includes("Email not confirmed")) {
          setErrorMessage("บัญชีนี้ยังไม่ได้รับการยืนยันอีเมล กรุณากดลิงก์ในอีเมลของคุณ หรือกดส่งอีเมลยืนยันอีกครั้ง");
          setShowResend(true);
        } else {
          setErrorMessage(error.message);
        }
        setIsLoading(false);
        return;
      }

      if (data.session) {
        setSuccessMessage("เข้าสู่ระบบสำเร็จ! กำลังนำทาง...");
        if (nextUrl.startsWith("/api/")) {
          window.location.href = nextUrl;
          return;
        }
        router.push(nextUrl);
        router.refresh();
      } else {
        setIsLoading(false);
      }
    } catch (err: any) {
      setErrorMessage("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
      setIsLoading(false);
    }
  };

  // ดำเนินการส่งอีเมลยืนยันอีกครั้ง
  const handleResendConfirmation = async () => {
    if (!email) {
      setErrorMessage("กรุณาระบุอีเมลเพื่อรับลิงก์ยืนยัน");
      return;
    }
    setResending(true);
    setErrorMessage(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${nextUrl}`,
        },
      });
      if (error) {
        if (/rate limit/i.test(error.message)) {
          setErrorMessage(
            "ขณะนี้ระบบส่งอีเมลยืนยันตัวตนเต็มชั่วคราว กรุณากดปุ่ม 'เข้าสู่ระบบด้วย Google' ด้านล่างเพื่อสมัครและเข้าใช้งานได้ทันทีครับ"
          );
        } else {
          setErrorMessage(`ไม่สามารถส่งอีเมลได้: ${error.message}`);
        }
      } else {
        setSuccessMessage("ส่งอีเมลยืนยันตัวตนใหม่อีกครั้งเรียบร้อยแล้ว! กรุณาตรวจสอบใน Inbox หรือโฟลเดอร์ Junk/Spam");
      }
    } catch (err: any) {
      setErrorMessage("เกิดข้อผิดพลาดในการส่งอีเมล กรุณาลองใหม่อีกครั้ง");
    } finally {
      setResending(false);
    }
  };

  // ดำเนินการสมัครสมาชิกใหม่
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowResend(false);

    if (password.length < 6) {
      setErrorMessage("รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร");
      setIsLoading(false);
      return;
    }

    try {
      // ป้องกันการค้างด้วย Timeout 15 วินาที
      const signUpPromise = supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${nextUrl}`,
        },
      });

      const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) =>
        setTimeout(() => reject(new Error("หมดเวลาเชื่อมต่อกับเซิร์ฟเวอร์ (Timeout) กรุณาลองใหม่อีกครั้ง")), 15000)
      );

      const { data, error } = await Promise.race([signUpPromise, timeoutPromise]);

      if (error) {
        if (error.message.includes("already registered")) {
          setErrorMessage("อีเมลนี้ถูกลงทะเบียนในระบบแล้ว กรุณาเลือกแท็บ 'เข้าสู่ระบบ'");
          setMode("signin");
        } else if (/rate limit/i.test(error.message)) {
          setErrorMessage(
            "ขณะนี้มีผู้สมัครด้วยอีเมลจำนวนมากทำให้ระบบส่งอีเมลยืนยันตัวตนเต็มชั่วคราว แนะนำให้กดปุ่ม 'เข้าสู่ระบบด้วย Google' ด้านล่างเพื่อเข้าใช้งานได้ทันทีครับ"
          );
        } else {
          setErrorMessage(error.message);
        }
        setIsLoading(false);
        return;
      }

      // ใน Supabase ถ้าอีเมลมีอยู่แล้วและ Confirm email เปิดอยู่ Identities จะเป็นอาเรย์ว่าง
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMessage("อีเมลนี้เคยลงทะเบียนไว้ในระบบแล้ว กรุณาเลือกแท็บ 'เข้าสู่ระบบ' หรือกดขอส่งอีเมลยืนยันใหม่");
        setShowResend(true);
        setIsLoading(false);
        return;
      }

      if (data.user && data.session) {
        // กรณี Confirm Email ปิดอยู่ (Instant Login)
        setSuccessMessage("สมัครสมาชิกสำเร็จ! กำลังนำคุณเข้าสู่แดชบอร์ด...");
        setTimeout(() => {
          router.push(nextUrl);
          router.refresh();
        }, 800);
      } else {
        // กรณี Supabase บังคับ Confirm Email
        setSuccessMessage(
          "สมัครสมาชิกสำเร็จ! เราได้ส่งลิงก์ยืนยันตัวตนไปยังอีเมลของคุณแล้ว กรุณากดลิงก์ในอีเมลเพื่อเปิดใช้งานบัญชี หรือตรวจในโฟลเดอร์ Junk/Spam"
        );
        setShowResend(true);
        setIsLoading(false);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "เกิดข้อผิดพลาดในการสมัครสมาชิก กรุณาลองใหม่อีกครั้ง");
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${nextUrl}`,
      },
    });

    if (error) {
      setErrorMessage(error.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full space-y-6">
      {/* Brand Header */}
      <div className="text-center space-y-2">
        <Link href="/" className="inline-flex items-center gap-2 group">
          <div className="w-10 h-10 rounded-2xl bg-slate-900 border border-slate-700/80 flex items-center justify-center shadow-md">
            <span className="text-white font-bold text-xl tracking-tighter flex items-center">
              A<span className="text-brand-orange">i</span>
            </span>
          </div>
          <span className="font-extrabold text-2xl tracking-tight text-white">
            ai<span className="text-white">full</span><span className="text-brand-orange">fill</span>
          </span>
        </Link>
        <h2 className="text-2xl font-extrabold text-white">
          {mode === "signin" ? "ยินดีต้อนรับกลับมา" : "เริ่มต้นเติมเต็มทักษะ AI"}
        </h2>
        <p className="text-xs text-slate-400">
          {mode === "signin"
            ? "เข้าสู่ระบบเพื่อเข้าถึงคอร์สเรียน คลังโค้ด และสิทธิ์ MCP"
            : "สมัครสมาชิกฟรี เพื่อเริ่มต้นทดลองเรียนและใช้งานเครื่องมือ AI"}
        </p>
      </div>

      {/* Card Box */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl tactile-card space-y-6">
        
        {/* Mode Switcher Tabs */}
        <div className="flex rounded-2xl bg-slate-950 p-1 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
              mode === "signin"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
              mode === "signup"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            สมัครสมาชิกใหม่
          </button>
        </div>

        {/* Alert Error / Success */}
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex flex-col gap-2 animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
            {showResend && (
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resending}
                className="self-start text-[11px] font-bold text-rose-300 underline hover:text-white disabled:opacity-50"
              >
                {resending ? "กำลังส่งอีเมล..." : "คลิกที่นี่เพื่อส่งอีเมลยืนยันตัวตนใหม่อีกครั้ง"}
              </button>
            )}
          </div>
        )}

        {successMessage && (
          <div className="p-3.5 rounded-2xl bg-brand-emerald/10 border border-brand-emerald/30 text-emerald-300 text-xs flex flex-col gap-2 animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-brand-emerald" />
              <span>{successMessage}</span>
            </div>
            {showResend && (
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resending}
                className="self-start text-[11px] font-bold text-brand-emerald underline hover:text-emerald-200 disabled:opacity-50"
              >
                {resending ? "กำลังส่ง..." : "ยังไม่ได้รับอีเมล? กดส่งใหม่อีกครั้ง"}
              </button>
            )}
          </div>
        )}

        {/* Google One-Click Login */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-200 bg-slate-950 border border-slate-800 hover:bg-slate-800 hover:text-white transition-colors flex items-center justify-center gap-2.5 shadow-sm disabled:opacity-50"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>เข้าสู่ระบบด้วย Google</span>
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-800" />
          <span className="flex-shrink-0 mx-3 text-[11px] text-slate-500 uppercase font-medium">
            หรือใช้อีเมล
          </span>
          <div className="flex-grow border-t border-slate-800" />
        </div>

        {/* Form */}
        <form onSubmit={mode === "signin" ? handleSignIn : handleSignUp} className="space-y-4">
          
          {mode === "signup" && (
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">ชื่อ-นามสกุล</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="เช่น บัณฑิต บุญฤทธิ์"
                  className="w-full pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-slate-500 bg-slate-950 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-emerald/30 focus:border-brand-emerald transition-all"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">อีเมลของคุณ</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-slate-500 bg-slate-950 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-emerald/30 focus:border-brand-emerald transition-all"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-300">รหัสผ่าน</label>
              {mode === "signin" && (
                <Link href="/forgot-password" className="text-[11px] text-brand-emerald hover:underline">
                  ลืมรหัสผ่าน?
                </Link>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-2.5 text-xs text-white placeholder:text-slate-500 bg-slate-950 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-emerald/30 focus:border-brand-emerald transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-brand-orange to-amber-500 hover:from-brand-orange-hover hover:to-amber-600 transition-all flex items-center justify-center gap-2 shadow-lg shadow-brand-orange/25 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังประมวลผล...</span>
              </>
            ) : (
              <>
                <span>{mode === "signin" ? "เข้าสู่ระบบทันที" : "สร้างบัญชีผู้ใช้ใหม่"}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

      </div>

      {/* Security Trust Footer */}
      <div className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-brand-emerald" />
        <span>ระบบความปลอดภัยมาตรฐาน Supabase Auth และ Row Level Security</span>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-brand-slate text-slate-100 bg-grid-pattern font-sans">
      <Suspense fallback={
        <div className="flex flex-col items-center justify-center space-y-2">
          <Loader2 className="w-8 h-8 text-brand-emerald animate-spin" />
          <span className="text-xs text-slate-400">กำลังโหลด...</span>
        </div>
      }>
        <LoginForm />
      </Suspense>
    </div>
  );
}
