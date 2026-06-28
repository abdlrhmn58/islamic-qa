"use client";

import ReactMarkdown from "react-markdown";
import type { Message, Citation } from "./ChatInterface";

function LoadingDots() {
  return (
    <div className="flex gap-1.5 items-center h-6 px-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-2 h-2 rounded-full bg-green"
          style={{ animation: `bounce-dot 1.2s ease-in-out ${i * 150}ms infinite` }}
        />
      ))}
    </div>
  );
}

const WORKFLOW_META: Record<string, { label: string; color: string }> = {
  fast_path:           { label: "⚡ سريع",          color: "text-green-bright border-green/30 bg-green-deep" },
  standard_path:       { label: "🔍 بحث شامل",      color: "text-ink-muted border-frame bg-surface-raised" },
  parallel_comparison: { label: "⚖️ مقارنة مذاهب", color: "text-gold-soft border-gold/30 bg-green-deep" },
  chain_verification:  { label: "🔗 تحقق حديث",     color: "text-gold-soft border-gold/30 bg-green-deep" },
  refuse_path:         { label: "🛡️ محجوب",         color: "text-red-400 border-red-900/40 bg-red-950/30" },
};

function CitationCard({ citation, index }: { citation: Citation; index: number }) {
  const meta     = citation.metadata;
  const isHadith = meta?.dataType === "hadith" || citation.category === "hadith";
  const isQuran  = meta?.dataType === "quran"  || citation.category === "quran";
  const icon     = isQuran ? "📖" : isHadith ? "📜" : "🔖";
  const bookName = meta?.book ?? citation.source;
  const chapter  = meta?.chapter;
  const number   = isHadith
    ? (meta?.number ?? meta?.hadithId)
    : isQuran
    ? (meta?.ayahNumber ? `آية ${meta.ayahNumber}` : undefined)
    : undefined;

  const score    = Math.round(citation.score * 100);
  const scoreCls =
    citation.score >= 0.9 ? "text-green-bright border-green/30 bg-green-deep"
    : citation.score >= 0.7 ? "text-ink-muted border-frame bg-surface-raised"
    :                          "text-ink-faint border-frame bg-surface";

  return (
    <div className="group relative flex flex-col gap-1.5 rounded-xl border border-frame bg-surface p-3 hover:border-green-muted transition-all">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-base shrink-0">{icon}</span>
          <span className="text-xs font-medium text-ink truncate">{bookName}</span>
        </div>
        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full border shrink-0 ${scoreCls}`}>
          {score}%
        </span>
      </div>

      {(chapter || number) && (
        <div className="flex flex-wrap gap-1">
          {chapter && (
            <span className="text-[10px] text-ink-muted bg-surface-raised px-2 py-0.5 rounded-full border border-frame truncate max-w-[140px]">
              {chapter}
            </span>
          )}
          {number && (
            <span className="text-[10px] font-mono text-green bg-green-deep px-2 py-0.5 rounded-full border border-green/20 shrink-0">
              #{number}
            </span>
          )}
        </div>
      )}

      <p className="hidden group-hover:block text-[10px] text-ink-muted leading-relaxed border-t border-frame pt-1.5 line-clamp-3">
        {citation.text.slice(0, 200)}…
      </p>

      <span className="absolute -top-2 -right-2 w-4 h-4 text-[9px] font-bold text-[#0A0E0C] bg-green rounded-full flex items-center justify-center shadow">
        {index + 1}
      </span>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser   = message.role === "user";
  const workflow = message.workflow ? (WORKFLOW_META[message.workflow] ?? null) : null;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-5 animate-fade-in`}>
      <div className={isUser ? "bubble-user" : "bubble-assistant"}>
        {message.isLoading ? (
          <LoadingDots />
        ) : (
          <>
            {isUser ? (
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
            ) : (
              <div className="prose-dark text-sm">
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
            )}


            {workflow && (
              <div className="mt-2 flex justify-end">
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${workflow.color}`}>
                  {workflow.label}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function MessageList({ messages }: { messages: Message[] }) {
  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 max-w-3xl mx-auto w-full">
      {messages.map((msg) => (
        <MessageBubble key={msg.id} message={msg} />
      ))}
    </div>
  );
}
