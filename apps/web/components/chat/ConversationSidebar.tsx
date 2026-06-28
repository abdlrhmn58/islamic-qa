"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import Link from "next/link";
import {
  MessageCircle, Plus, Clock, ChevronLeft, ChevronRight,
  LogIn, Pencil, Trash2, Check, X,
} from "lucide-react";

interface Conversation {
  id: string;
  title: string | null;
  language: string;
  madhab: string;
  updated_at: string;
}

type AuthState = "auth" | "guest" | null;

interface Props {
  activeId: string | null;
  onSelect: (id: string, language: string) => void;
  onNew: () => void;
}

function timeAgo(dateStr: string, isAr: boolean): string {
  const diff  = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  if (isAr) {
    if (mins  < 1)  return "الآن";
    if (mins  < 60) return `منذ ${mins} د`;
    if (hours < 24) return `منذ ${hours} س`;
    return `منذ ${days} ي`;
  }
  if (mins  < 1)  return "just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export default function ConversationSidebar({ activeId, onSelect, onNew }: Props) {
  const locale = useLocale();
  const isAr   = locale === "ar";

  const [authState,     setAuthState]     = useState<AuthState>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [collapsed,     setCollapsed]     = useState(false);

  // Rename state
  const [renamingId,    setRenamingId]    = useState<string | null>(null);
  const [renameValue,   setRenameValue]   = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Delete confirm state
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function fetchList() {
    setAuthState(null);
    fetch("/api/conversations")
      .then(async (r) => {
        if (r.status === 401) { setAuthState("guest"); return; }
        const d = await r.json();
        setConversations(d.conversations ?? []);
        setAuthState("auth");
      })
      .catch(() => setAuthState("guest"));
  }

  useEffect(() => { fetchList(); }, [activeId]);

  // Focus rename input when it appears
  useEffect(() => {
    if (renamingId) renameInputRef.current?.focus();
  }, [renamingId]);

  function startRename(c: Conversation, e: React.MouseEvent) {
    e.stopPropagation();
    setRenamingId(c.id);
    setRenameValue(c.title ?? "");
    setDeletingId(null);
  }

  async function confirmRename(id: string) {
    const title = renameValue.trim();
    if (!title) { setRenamingId(null); return; }
    // Optimistic update
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c))
    );
    setRenamingId(null);
    await fetch(`/api/conversations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
  }

  function cancelRename() { setRenamingId(null); }

  function startDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    setDeletingId(id);
    setRenamingId(null);
  }

  async function confirmDelete(id: string) {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setDeletingId(null);
    if (activeId === id) onNew();
    await fetch(`/api/conversations/${id}`, { method: "DELETE" });
  }

  function cancelDelete() { setDeletingId(null); }

  const collapseIcon = isAr
    ? (collapsed ? <ChevronLeft size={14} /> : <ChevronRight size={14} />)
    : (collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />);

  return (
    <aside
      className={`hidden md:flex flex-col border-frame bg-surface transition-all duration-200 shrink-0 ${
        isAr ? "border-l" : "border-r"
      } ${collapsed ? "w-10" : "w-60"}`}
    >
      {/* Toggle */}
      <button
        onClick={() => setCollapsed((v) => !v)}
        className="flex items-center justify-center h-10 text-ink-muted hover:text-ink hover:bg-surface-raised transition-colors shrink-0 border-b border-frame"
        title={collapsed ? (isAr ? "توسيع" : "Expand") : (isAr ? "طي" : "Collapse")}
      >
        {collapseIcon}
      </button>

      {!collapsed && (
        <>
          {/* New chat */}
          <button
            onClick={onNew}
            className={`flex items-center gap-2 mx-2 mt-2 mb-1 px-3 py-2 rounded-lg text-xs font-medium bg-green-deep text-green hover:bg-green/10 transition-colors ${
              isAr ? "flex-row-reverse font-arabic" : ""
            }`}
          >
            <Plus size={14} />
            {isAr ? "محادثة جديدة" : "New chat"}
          </button>

          <div className="flex-1 overflow-y-auto py-1">
            {/* Loading */}
            {authState === null && (
              <div className="flex justify-center py-6">
                <span className="w-4 h-4 rounded-full border-2 border-green border-t-transparent animate-spin" />
              </div>
            )}

            {/* Guest CTA */}
            {authState === "guest" && (
              <div className={`flex flex-col items-center gap-3 px-4 py-8 ${isAr ? "font-arabic" : ""}`}>
                <LogIn size={22} className="text-ink-faint" />
                <p className="text-[11px] text-ink-faint text-center leading-snug">
                  {isAr ? "سجّل الدخول لحفظ محادثاتك" : "Sign in to save your chats"}
                </p>
                <Link
                  href={`/${locale}/auth/login`}
                  className="text-[11px] font-medium px-3 py-1.5 rounded-lg bg-green-deep text-green hover:bg-green/10 transition-colors"
                >
                  {isAr ? "تسجيل الدخول" : "Sign in"}
                </Link>
              </div>
            )}

            {/* Empty state */}
            {authState === "auth" && conversations.length === 0 && (
              <p className={`text-[11px] text-ink-faint text-center py-6 px-3 ${isAr ? "font-arabic" : ""}`}>
                {isAr ? "لا توجد محادثات بعد" : "No conversations yet"}
              </p>
            )}

            {/* Conversation list */}
            {authState === "auth" && conversations.map((c) => {
              const active    = c.id === activeId;
              const isRenaming = renamingId === c.id;
              const isDeleting = deletingId === c.id;

              return (
                <div
                  key={c.id}
                  className={`group relative flex flex-col gap-0.5 px-3 py-2.5 transition-colors cursor-pointer select-none ${
                    active
                      ? `bg-green-deep ${isAr ? "border-l-2" : "border-r-2"} border-green`
                      : "hover:bg-surface-raised"
                  }`}
                  onClick={() => { if (!isRenaming && !isDeleting) onSelect(c.id, c.language); }}
                >
                  {/* ── Rename mode ─────────────────────────────────── */}
                  {isRenaming ? (
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        ref={renameInputRef}
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") confirmRename(c.id);
                          if (e.key === "Escape") cancelRename();
                        }}
                        maxLength={120}
                        className={`flex-1 min-w-0 text-[11px] bg-surface-raised border border-green/40 rounded px-1.5 py-0.5 text-ink focus:outline-none focus:ring-1 focus:ring-green ${
                          isAr ? "text-right font-arabic" : ""
                        }`}
                      />
                      <button onClick={() => confirmRename(c.id)} className="text-green hover:text-green-bright shrink-0">
                        <Check size={13} />
                      </button>
                      <button onClick={cancelRename} className="text-ink-faint hover:text-ink shrink-0">
                        <X size={13} />
                      </button>
                    </div>
                  ) : isDeleting ? (
                    /* ── Delete confirm mode ───────────────────────── */
                    <div className="flex flex-col gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <p className={`text-[10px] text-red-400 leading-snug ${isAr ? "text-right font-arabic" : ""}`}>
                        {isAr ? "حذف هذه المحادثة؟" : "Delete this chat?"}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => confirmDelete(c.id)}
                          className="flex-1 text-[10px] py-0.5 rounded bg-red-900/40 text-red-400 hover:bg-red-900/60 transition-colors"
                        >
                          {isAr ? "حذف" : "Delete"}
                        </button>
                        <button
                          onClick={cancelDelete}
                          className="flex-1 text-[10px] py-0.5 rounded bg-surface-raised text-ink-muted hover:bg-surface transition-colors"
                        >
                          {isAr ? "إلغاء" : "Cancel"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* ── Normal mode ───────────────────────────────── */
                    <>
                      <div className="flex items-start gap-1.5 w-full">
                        <MessageCircle
                          size={12}
                          className={`mt-0.5 shrink-0 ${active ? "text-green" : "text-ink-faint"}`}
                        />
                        <span
                          className={`text-[11px] leading-snug line-clamp-2 flex-1 min-w-0 ${
                            active ? "text-ink" : "text-ink-muted"
                          } ${isAr ? "font-arabic text-right" : ""}`}
                        >
                          {c.title ?? (isAr ? "محادثة" : "Conversation")}
                        </span>
                        {/* Action icons — visible on hover */}
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          <button
                            onClick={(e) => startRename(c, e)}
                            className="p-0.5 rounded text-ink-faint hover:text-ink hover:bg-surface transition-colors"
                            title={isAr ? "تغيير الاسم" : "Rename"}
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            onClick={(e) => startDelete(c.id, e)}
                            className="p-0.5 rounded text-ink-faint hover:text-red-400 hover:bg-surface transition-colors"
                            title={isAr ? "حذف" : "Delete"}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                      <div className={`flex items-center gap-1 ${isAr ? "flex-row-reverse" : ""} pl-5`}>
                        <Clock size={9} className="text-ink-faint" />
                        <span className="text-[9px] text-ink-faint">
                          {timeAgo(c.updated_at, isAr)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}
