"use client";

import { useTranslations } from "next-intl";
import { BRAND } from "@/lib/config";

export default function Footer() {
  const t    = useTranslations("footer");
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-frame mt-auto">
      <div className="gold-line" />
      <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col md:flex-row items-center justify-between gap-3">
        <p className="text-xs text-ink-muted text-center">{t("disclaimer")}</p>
        <p className="text-xs text-ink-faint shrink-0">
          {BRAND ? `${BRAND} · ` : ""}{year} · {t("rights")}
        </p>
      </div>
    </footer>
  );
}
