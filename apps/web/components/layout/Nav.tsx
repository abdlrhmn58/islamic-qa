"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { MessageCircle, Info, LogIn, LogOut, Menu, X, User } from "lucide-react";
import { useState, useEffect } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { BRAND } from "@/lib/config";

export default function Nav() {
  const t      = useTranslations("nav");
  const locale = useLocale();
  const path   = usePathname();
  const router = useRouter();
  const [open,  setOpen]  = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user?.email ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push(`/${locale}`);
  }

  const otherLocale = locale === "ar" ? "en" : "ar";
  const otherLabel  = locale === "ar" ? "EN" : "ع";

  const pathWithoutLocale = path.replace(new RegExp(`^/${locale}`), "") || "/";
  const switchHref        = `/${otherLocale}${pathWithoutLocale}`;

  const links = [
    { href: `/${locale}`,       label: t("home"),  icon: null },
    { href: `/${locale}/chat`,  label: t("chat"),  icon: <MessageCircle size={15} /> },
    { href: `/${locale}/about`, label: t("about"), icon: <Info size={15} /> },
  ];

  const isAr = locale === "ar";

  return (
    <nav className="sticky top-0 z-50 glass">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">

        {/* Logo */}
        <Link href={`/${locale}`} className="flex items-center gap-2 shrink-0">
          <span className="text-gold text-lg font-bold leading-none">✦</span>
          {BRAND && (
            <span className="text-ink font-semibold tracking-tight text-sm">{BRAND}</span>
          )}
        </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-1">
          {links.map(({ href, label, icon }) => {
            const active = path === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  active
                    ? "text-gold bg-green-deep"
                    : "text-ink-muted hover:text-ink hover:bg-surface-raised"
                }`}
              >
                {icon}
                {label}
              </Link>
            );
          })}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2">
          <Link
            href={switchHref}
            className="text-xs text-ink-muted hover:text-gold border border-frame px-2.5 py-1 rounded-lg transition-colors"
          >
            {otherLabel}
          </Link>

          {email ? (
            <div className="hidden md:flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-ink-muted border border-frame px-2.5 py-1 rounded-lg">
                <User size={12} className="text-green shrink-0" />
                <span className="max-w-[140px] truncate">{email}</span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 text-sm text-ink-muted hover:text-red-400 transition-colors"
                title={isAr ? "تسجيل الخروج" : "Sign out"}
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <Link
              href={`/${locale}/auth/login`}
              className="hidden md:flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink transition-colors"
            >
              <LogIn size={14} />
              {t("login")}
            </Link>
          )}

          <button
            className="md:hidden text-ink-muted hover:text-ink p-1"
            onClick={() => setOpen((v) => !v)}
            aria-label="toggle menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-frame bg-surface px-4 py-3 flex flex-col gap-1">
          {links.map(({ href, label, icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink-muted hover:text-ink hover:bg-surface-raised transition-colors"
            >
              {icon}
              {label}
            </Link>
          ))}
          {email ? (
            <>
              <div className="flex items-center gap-2 px-3 py-2 text-xs text-ink-muted border-t border-frame mt-1 pt-2">
                <User size={12} className="text-green" />
                <span className="truncate">{email}</span>
              </div>
              <button
                onClick={() => { setOpen(false); handleLogout(); }}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-400 hover:bg-surface-raised transition-colors"
              >
                <LogOut size={15} />
                {isAr ? "تسجيل الخروج" : "Sign out"}
              </button>
            </>
          ) : (
            <Link
              href={`/${locale}/auth/login`}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink-muted hover:text-ink hover:bg-surface-raised transition-colors"
            >
              <LogIn size={15} />
              {t("login")}
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
