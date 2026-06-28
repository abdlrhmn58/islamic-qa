"""
Pydantic schemas mirroring TypeScript packages/shared/src/validation.ts
"""
import re
from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator

_UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)


class AskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=2000)
    language: Literal["ar", "en", "fr", "ur", "id"] = "ar"
    madhab: Literal["hanafi", "maliki", "shafii", "hanbali", "general"] = "general"
    conversation_id: str | None = Field(default=None, alias="conversationId")
    stream: bool = False

    @field_validator("question")
    @classmethod
    def strip_question(cls, v: str) -> str:
        return v.strip()

    @field_validator("conversation_id", mode="before")
    @classmethod
    def validate_conversation_uuid(cls, v: str | None) -> str | None:
        if v is not None and not _UUID_RE.match(str(v)):
            raise ValueError("conversationId must be a valid UUID")
        return v

    model_config = {"populate_by_name": True}


class CitationMetadata(BaseModel):
    book: str | None = None
    chapter: str | None = None
    number: int | None = None
    hadith_id: str | None = Field(default=None, alias="hadithId")
    ayah_number: int | None = Field(default=None, alias="ayahNumber")
    data_type: str | None = Field(default=None, alias="dataType")

    model_config = {"populate_by_name": True}


class Citation(BaseModel):
    id: str
    text: str
    source: str
    score: float
    category: str | None = None
    source_url: str | None = Field(default=None, alias="sourceUrl")
    metadata: dict[str, Any] | None = None

    model_config = {"populate_by_name": True}


class ResponseMetadata(BaseModel):
    model: str
    duration_ms: int = Field(alias="durationMs")
    cost_usd: float = Field(alias="costUsd")
    tokens_in: int = Field(alias="tokensIn")
    tokens_out: int = Field(alias="tokensOut")

    model_config = {"populate_by_name": True}


class HistoryTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str
