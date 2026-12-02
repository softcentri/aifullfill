import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  await supabase.auth.getUser();

  // Fallback recovery: if Supabase redirects to "/" (Site URL) with ?code=... or ?token_hash=...&type=recovery
  // when a specific redirectTo wasn't matched in Supabase URL allowlist, forward to /auth/callback.
  if (request.nextUrl.pathname === "/") {
    const code = request.nextUrl.searchParams.get("code");
    const tokenHash = request.nextUrl.searchParams.get("token_hash");
    const type = request.nextUrl.searchParams.get("type");
    if (tokenHash && type) {
      const callbackUrl = request.nextUrl.clone();
      callbackUrl.pathname = "/auth/callback";
      if (!callbackUrl.searchParams.get("next") && type === "recovery") {
        callbackUrl.searchParams.set("next", "/reset-password");
      }
      return NextResponse.redirect(callbackUrl);
    }
    if (code) {
      const callbackUrl = request.nextUrl.clone();
      callbackUrl.pathname = "/auth/callback";
      if (!callbackUrl.searchParams.get("next")) {
        callbackUrl.searchParams.set("next", "/reset-password");
      }
      return NextResponse.redirect(callbackUrl);
    }
  }

  // Capture ?ref=CODE for Affiliate tracking (valid for 30 days)
  const refCode = request.nextUrl.searchParams.get("ref");
  if (refCode && refCode.trim().length > 0) {
    const cleanRef = refCode.trim().toUpperCase();
    supabaseResponse.cookies.set("affiliate_ref", cleanRef, {
      maxAge: 30 * 24 * 60 * 60, // 30 days
      path: "/",
      httpOnly: false, // accessible to client checkout if needed
      sameSite: "lax",
    });
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
