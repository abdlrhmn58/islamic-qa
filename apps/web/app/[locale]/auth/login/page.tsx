"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { LogIn, Loader2 } from "lucide-react";

export default function LoginPage() {
  const { locale }    = useParams<{ locale: string }>();
  const isAr          = locale === "ar";
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) {
        setError(isAr ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : "Invalid email or password.");
        return;
      }
      window.location.href = `/${locale}/chat`;
    } catch {
      setError(isAr ? "تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت." : "Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo mark */}
        <div className="text-center mb-8">
          <span className="text-gold text-3xl">✦</span>
        </div>

        <div className="bg-surface border border-frame rounded-2xl p-8">
          <h1 className={`text-xl font-bold text-ink mb-6 ${isAr ? "font-arabic text-right" : ""}`}>
            {isAr ? "تسجيل الدخول" : "Sign in"}
          </h1>

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className={`text-xs text-ink-muted ${isAr ? "text-right" : ""}`}>
                {isAr ? "البريد الإلكتروني" : "Email"}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                dir="ltr"
                className="px-3 py-2.5 rounded-lg border border-frame bg-surface-raised text-ink text-sm
                  focus:outline-none focus:ring-1 focus:ring-green focus:border-green transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className={`text-xs text-ink-muted ${isAr ? "text-right" : ""}`}>
                {isAr ? "كلمة المرور" : "Password"}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                dir="ltr"
                className="px-3 py-2.5 rounded-lg border border-frame bg-surface-raised text-ink text-sm
                  focus:outline-none focus:ring-1 focus:ring-green focus:border-green transition-colors"
              />
            </div>

            {error && (
              <p className="text-xs text-red-400 text-center">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 flex items-center justify-center gap-2 bg-green hover:bg-green-bright
                text-[#0A0E0C] font-semibold py-2.5 rounded-xl transition-colors
                disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
              {isAr ? "دخول" : "Sign in"}
            </button>
          </form>

          <div className={`mt-5 text-xs text-ink-muted text-center ${isAr ? "font-arabic" : ""}`}>
            {isAr ? "ليس لديك حساب؟" : "Don't have an account?"}{" "}
            <Link href={`/${locale}/auth/signup`} className="text-green hover:text-green-bright transition-colors">
              {isAr ? "إنشاء حساب" : "Sign up"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
