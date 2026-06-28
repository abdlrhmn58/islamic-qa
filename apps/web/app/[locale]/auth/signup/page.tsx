"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { UserPlus, Loader2 } from "lucide-react";

export default function SignupPage() {
  const { locale }    = useParams<{ locale: string }>();
  const isAr          = locale === "ar";
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [done,     setDone]     = useState(false);
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/api/auth/callback` },
      });
      if (err) {
        setError(isAr ? "حدث خطأ أثناء إنشاء الحساب. يُرجى المحاولة مرة أخرى." : "Failed to create account. Please try again.");
        return;
      }
      setDone(true);
    } catch {
      setError(isAr ? "تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت." : "Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col min-h-dvh items-center justify-center px-4">
        <div className="w-full max-w-sm bg-surface border border-frame rounded-2xl p-8 text-center">
          <span className="text-gold text-3xl mb-4 block">✦</span>
          <h2 className={`text-lg font-bold text-ink mb-3 ${isAr ? "font-arabic" : ""}`}>
            {isAr ? "تم إرسال رابط التأكيد" : "Check your email"}
          </h2>
          <p className="text-sm text-ink-muted">
            {isAr
              ? "أرسلنا رابطاً لتأكيد بريدك الإلكتروني. افتح البريد وأكمل التسجيل."
              : "We sent a confirmation link to your email. Open it to complete sign-up."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="text-gold text-3xl">✦</span>
        </div>

        <div className="bg-surface border border-frame rounded-2xl p-8">
          <h1 className={`text-xl font-bold text-ink mb-6 ${isAr ? "font-arabic text-right" : ""}`}>
            {isAr ? "إنشاء حساب جديد" : "Create an account"}
          </h1>

          <form onSubmit={handleSignup} className="flex flex-col gap-4">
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
                minLength={8}
                dir="ltr"
                className="px-3 py-2.5 rounded-lg border border-frame bg-surface-raised text-ink text-sm
                  focus:outline-none focus:ring-1 focus:ring-green focus:border-green transition-colors"
              />
            </div>

            {error && <p className="text-xs text-red-400 text-center">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 flex items-center justify-center gap-2 bg-green hover:bg-green-bright
                text-[#0A0E0C] font-semibold py-2.5 rounded-xl transition-colors
                disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
              {isAr ? "إنشاء حساب" : "Create account"}
            </button>
          </form>

          <div className={`mt-5 text-xs text-ink-muted text-center ${isAr ? "font-arabic" : ""}`}>
            {isAr ? "لديك حساب بالفعل؟" : "Already have an account?"}{" "}
            <Link href={`/${locale}/auth/login`} className="text-green hover:text-green-bright transition-colors">
              {isAr ? "تسجيل الدخول" : "Sign in"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
