"use client";

import { useState, useRef, type KeyboardEvent } from "react";
import { Send, Loader2 } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";

interface InputBoxProps {
  onSend: (question: string, madhab: string) => void;
  isLoading: boolean;
}

const EXAMPLE_QUESTIONS_AR = [
  "ما حكم صلاة الضحى؟",
  "ما فضل قراءة سورة الكهف يوم الجمعة؟",
  "قارن بين المذاهب الأربعة في حكم الوتر",
];

const EXAMPLE_QUESTIONS_EN = [
  "What is the ruling on Duha prayer?",
  "Compare the four madhabs on witr prayer",
  "Is this hadith authentic: 'Whoever fasts Ramadan with faith'?",
];

export default function InputBox({ onSend, isLoading }: InputBoxProps) {
  const t      = useTranslations("chat");
  const locale  = useLocale();
  const isAr    = locale === "ar";
  const [question, setQuestion] = useState("");
  const [madhab,   setMadhab]   = useState("general");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const examples = isAr ? EXAMPLE_QUESTIONS_AR : EXAMPLE_QUESTIONS_EN;

  function handleSend() {
    const trimmed = question.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed, madhab);
    setQuestion("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  function handleInput() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }

  return (
    <div className="border-t border-frame bg-surface px-4 py-3">
      <div className="flex gap-2 flex-wrap mb-3">
        {examples.map((q) => (
          <button
            key={q}
            onClick={() => setQuestion(q)}
            className="text-[11px] text-ink-muted border border-frame px-3 py-1 rounded-full hover:border-green-muted hover:text-ink transition-colors truncate max-w-[200px]"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="flex gap-2 items-end max-w-3xl mx-auto">
        <select
          value={madhab}
          onChange={(e) => setMadhab(e.target.value)}
          className="text-xs border border-frame rounded-lg px-2.5 py-2.5 bg-surface-raised text-ink-muted
            focus:outline-none focus:ring-1 focus:ring-green shrink-0 hover:border-green-muted transition-colors"
        >
          <option value="general">{t("madhab_general")}</option>
          <option value="hanafi">{t("madhab_hanafi")}</option>
          <option value="maliki">{t("madhab_maliki")}</option>
          <option value="shafii">{t("madhab_shafii")}</option>
          <option value="hanbali">{t("madhab_hanbali")}</option>
        </select>

        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            onInput={handleInput}
            placeholder={t("placeholder")}
            rows={1}
            disabled={isLoading}
            className="w-full resize-none border border-frame rounded-xl px-4 py-2.5
              bg-surface-raised text-ink placeholder:text-ink-faint text-sm
              focus:outline-none focus:ring-1 focus:ring-green focus:border-green
              disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            style={{ minHeight: "44px", maxHeight: "180px" }}
          />
        </div>

        <button
          onClick={handleSend}
          disabled={!question.trim() || isLoading}
          className="bg-green hover:bg-green-bright text-[#0A0E0C] px-4 py-2.5 rounded-xl
            disabled:opacity-40 disabled:cursor-not-allowed
            flex items-center gap-1.5 shrink-0 font-semibold text-sm transition-colors"
        >
          {isLoading
            ? <Loader2 size={16} className="animate-spin" />
            : <Send size={16} />
          }
          <span className="hidden sm:inline">{t("send")}</span>
        </button>
      </div>
    </div>
  );
}
