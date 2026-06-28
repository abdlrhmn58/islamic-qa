-- ============================================================
-- Migration 002: qa_logs table + service-role bypass policies
-- Run after 001_initial_schema.sql
-- ============================================================

-- ── qa_logs: Python backend writes here (fire-and-forget) ─────────────────────
-- Flat table for quick analytics — NOT conversation-specific (no FK to conversations)
-- Populated by the FastAPI service using the service role key (bypasses RLS).

CREATE TABLE IF NOT EXISTS qa_logs (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  question         TEXT NOT NULL,
  answer           TEXT NOT NULL,
  madhab           TEXT NOT NULL DEFAULT 'general',
  language         TEXT NOT NULL DEFAULT 'ar',
  workflow         TEXT NOT NULL,
  model            TEXT NOT NULL,
  tokens_in        INTEGER NOT NULL DEFAULT 0,
  tokens_out       INTEGER NOT NULL DEFAULT 0,
  cost_usd         NUMERIC(10, 6) NOT NULL DEFAULT 0,
  duration_ms      INTEGER NOT NULL DEFAULT 0,
  conversation_id  TEXT,              -- UUID string, no FK (guest conversations have no DB row)
  citations_count  INTEGER NOT NULL DEFAULT 0,
  safety_level     TEXT CHECK (safety_level IN ('SAFE', 'SENSITIVE', 'DANGEROUS')) DEFAULT 'SAFE',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_qa_logs_created  ON qa_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_qa_logs_workflow ON qa_logs(workflow, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_qa_logs_cost     ON qa_logs(cost_usd, created_at DESC);

-- RLS: public can't read qa_logs; only service role and admins
ALTER TABLE qa_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view qa_logs"
  ON qa_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- ── Service-role bypass policies ───────────────────────────────────────────────
-- The Python FastAPI backend uses SUPABASE_SERVICE_ROLE_KEY.
-- Service role already bypasses RLS by default in Supabase, but we add
-- explicit INSERT policies so the Python backend can write even if that
-- default ever changes.

-- Allow service role to insert messages (on behalf of authenticated users)
CREATE POLICY "Service role inserts messages"
  ON messages FOR INSERT
  WITH CHECK (true);

-- Allow service role to insert citations
CREATE POLICY "Service role inserts citations"
  ON message_citations FOR INSERT
  WITH CHECK (true);

-- Allow service role to insert/read error_logs
CREATE POLICY "Service role manages error_logs"
  ON error_logs FOR ALL
  USING (true)
  WITH CHECK (true);

-- Allow service role to upsert analytics_daily
CREATE POLICY "Service role manages analytics"
  ON analytics_daily FOR ALL
  USING (true)
  WITH CHECK (true);
