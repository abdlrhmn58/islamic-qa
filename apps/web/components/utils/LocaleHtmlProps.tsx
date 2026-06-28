"use client";

import { useEffect } from "react";

export default function LocaleHtmlProps({ locale }: { locale: string }) {
  const isAr = locale === "ar";
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir  = isAr ? "rtl" : "ltr";
    document.documentElement.classList.add("dark");
  }, [locale, isAr]);
  return null;
}
