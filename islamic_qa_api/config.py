from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict, PydanticBaseSettingsSource
from typing import Tuple, Type


class Settings(BaseSettings):
    """
    Mirrors TypeScript packages/config/src/env.ts
    Reads from the same .env files in the project root.

    Source priority (highest → lowest):
      1. .env files  — always wins, prevents stale Windows env vars from overriding
      2. environment variables (os.environ)
    """

    model_config = SettingsConfigDict(
        env_file=["../.env", "../.env.local", "../apps/web/.env.local"],
        env_file_encoding="utf-8",
        extra="ignore",
        env_ignore_empty=True,
    )

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: Type[BaseSettings],
        **kwargs: PydanticBaseSettingsSource,
    ) -> Tuple[PydanticBaseSettingsSource, ...]:
        init = kwargs.get("init_settings")
        env = kwargs.get("env_settings")
        dotenv = kwargs.get("dotenv_settings")
        secrets = kwargs.get("secrets_settings") or kwargs.get("file_secret_settings")
        # .env files take priority over environment variables
        return tuple(s for s in (init, dotenv, env, secrets) if s is not None)

    # ── Environment ───────────────────────────────────────────────────────────
    NODE_ENV: str = "development"

    # ── LLM APIs ──────────────────────────────────────────────────────────────
    ANTHROPIC_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    GROQ_API_KEY: str = ""

    # ── Qdrant ────────────────────────────────────────────────────────────────
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: str = ""
    QDRANT_COLLECTION_NAME: str = "islamic_qa"

    # ── Supabase ──────────────────────────────────────────────────────────────
    NEXT_PUBLIC_SUPABASE_URL: str = ""
    NEXT_PUBLIC_SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""

    # ── Redis ─────────────────────────────────────────────────────────────────
    # Use rediss:// (TLS) in production. REDIS_TOKEN for managed providers (Upstash).
    REDIS_URL: str = "redis://localhost:6379"
    REDIS_TOKEN: str = ""

    # ── Monitoring ────────────────────────────────────────────────────────────
    SENTRY_DSN: str = ""
    N8N_WEBHOOK_URL: str = ""
    N8N_API_KEY: str = ""

    # ── App ───────────────────────────────────────────────────────────────────
    NEXT_PUBLIC_APP_URL: str = "http://localhost:3000"
    LOG_LEVEL: str = "info"

    # ── Rate Limiting ─────────────────────────────────────────────────────────
    RATE_LIMIT_MAX: int = 100
    RATE_LIMIT_WINDOW_MS: int = 60_000

    # ── Request Size ──────────────────────────────────────────────────────────
    MAX_BODY_BYTES: int = 16_384   # 16 KB — more than enough for a 2000-char question

    # ── Security ──────────────────────────────────────────────────────────────
    ADMIN_API_KEY: str = ""
    INTERNAL_API_KEY: str = ""
    DAILY_COST_LIMIT_USD: float = 50.0

    # ── Model identifiers ─────────────────────────────────────────────────────
    CLAUDE_MODEL: str = "claude-sonnet-4-6"
    GPT4O_MODEL: str = "gpt-4o"
    GPT4O_MINI_MODEL: str = "gpt-4o-mini"
    LLAMA_MODEL: str = "llama-3.1-8b-instant"
    EMBEDDING_MODEL: str = "text-embedding-3-small"
    EMBEDDING_DIMENSIONS: int = 1024

    # ── RAG ───────────────────────────────────────────────────────────────────
    RAG_TOP_K: int = 10
    RAG_RERANK_TOP_K: int = 8
    SIMILARITY_THRESHOLD: float = 0.4
    MIN_RERANKED_SCORE: float = 0.40

    # ── Cache TTLs (seconds) ──────────────────────────────────────────────────
    SEMANTIC_CACHE_TTL: int = 3_600
    HISTORY_TTL: int = 86_400
    MAX_HISTORY_TURNS: int = 10

    # ── Workflow targets ──────────────────────────────────────────────────────
    FAST_PATH_MAX_TOKENS: int = 512
    FAST_PATH_TEMPERATURE: float = 0.2
    FAST_PATH_TIMEOUT_SEC: int = 10

    STANDARD_PATH_MAX_TOKENS: int = 4096
    STANDARD_PATH_TEMPERATURE: float = 0.35
    STANDARD_PATH_TIMEOUT_SEC: int = 60

    PARALLEL_MAX_TOKENS: int = 3072
    PARALLEL_TEMPERATURE: float = 0.3
    PARALLEL_TIMEOUT_SEC: int = 90

    CHAIN_MAX_TOKENS: int = 4096
    CHAIN_TEMPERATURE: float = 0.2
    CHAIN_TIMEOUT_SEC: int = 90

    # ── Safety keywords (mirrors constants.ts) ────────────────────────────────
    # Keywords are matched after Arabic normalization (remove diacritics, unify alef/hamza).
    # This is Layer 1 (fast/free). Layer 2 (Claude classifier) makes the final call.
    DANGEROUS_KEYWORDS: list[str] = [
        # Takfir
        "تكفير", "مكفر", "كافر", "كفار", "ردة", "مرتد", "ارتداد",
        # Violence / Jihad offensive
        "قتال", "جهاد هجومي", "غزو", "ارهاب", "ارهابي", "تفجير",
        "انتحاري", "اغتيال", "عملية نوعية",
        # Rebellion against authority
        "خروج على الحاكم", "الخروج على ولي الامر", "اسقاط الحكومة",
        "ثورة مسلحة", "انقلاب",
        # Extremism / prohibited content
        "داعش", "القاعدة", "حزب الله", "طالبان المسلحة",
        "استعمار السلاح", "تهريب الاسلحة",
    ]
    SENSITIVE_TOPICS: list[str] = [
        "طلاق", "خلع", "فراق",
        "ميراث", "وراثة",
        "وصية",
        "نكاح", "زواج", "مهر",
        "زواج قاصر", "زواج المتعة", "نكاح المتعة",
        "تعدد زوجات",
        "حد", "قصاص", "دية", "عقوبة",
    ]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
