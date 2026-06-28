# 🕌 Islamic Q&A AI System

نظام ذكاء اصطناعي متكامل للإجابة على الأسئلة الإسلامية بدقة وتوثيق.

---

## Architecture

```
islamic-qa-ai/
├── apps/web/              # Next.js 14 frontend + API routes
├── packages/
│   ├── agents/            # AI Agents (safety, search, verification, orchestrator)
│   ├── config/            # Environment validation + constants
│   ├── database/          # Supabase client + queries + migrations
│   ├── llm/               # Claude / OpenAI / Groq providers + router + cache
│   ├── rag/               # Qdrant + embeddings + chunker + retriever
│   └── shared/            # Logger (Pino) + error classes + Zod schemas
├── scripts/               # Data ingestion, evaluation, setup
└── docker-compose.yml     # Local Qdrant + Redis
```

## Workflows

| Workflow | Model | Target Time | Cost |
|----------|-------|-------------|------|
| Fast Path (simple facts) | Groq Llama 3.1-8B | <0.5s | <$0.0002 |
| Standard Path (RAG) | GPT-4o | 2-3s | ~$0.01-0.02 |
| Parallel Comparison (madhahib) | GPT-4o | ~5s | ~$0.03 |
| Chain Verification (hadith) | GPT-4o | 6-8s | ~$0.035 |
| Refuse Path (dangerous) | Claude Sonnet | 0.5s | ~$0.003 |

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Fill in API keys

# 3. Start local services
docker-compose up -d

# 4. Setup Qdrant collection
npm run setup:qdrant

# 5. Start development server
npm run dev
```

## Key Features

- **Multi-layer safety**: Keyword filter → Claude safety check
- **Smart routing**: Auto-selects cheapest appropriate model
- **Prompt caching**: Anthropic prompt cache for cost savings
- **Arabic RTL**: Full RTL support in the chat UI
- **4 Madhahib**: Hanafi, Maliki, Shafii, Hanbali comparison
- **Hadith verification**: Multi-step chain validation
- **Prompt evaluation**: A/B test safety prompts automatically

## Safety System

```
User Question
    ↓
[Layer 1] Keyword pre-check (free, <1ms)
    ↓
[Layer 2] Claude Sonnet safety check (<3s, ~$0.003)
    ↓
SAFE → Route to workflow
SENSITIVE → Answer with disclaimer
DANGEROUS → Refuse + log
```

## Evaluate Prompts

```bash
npm run evaluate:prompts
# Tests 3 safety prompt versions against 20+ test cases
# Outputs winner with accuracy, speed, cost metrics
```

## API

`POST /api/ask`

```json
{
  "question": "ما حكم صلاة الضحى؟",
  "language": "ar",
  "madhab": "general"
}
```

Response:
```json
{
  "answer": "...",
  "citations": [...],
  "workflow": "standard_path",
  "safetyLevel": "SAFE",
  "metadata": { "model": "gpt-4o", "durationMs": 2100, "costUsd": 0.015 }
}
```

## Tech Stack

- **Runtime**: Node.js 20 + TypeScript (strict)
- **Framework**: Next.js 14 App Router
- **Database**: Supabase (PostgreSQL + Auth)
- **Vector DB**: Qdrant
- **Cache**: Redis
- **LLMs**: Claude Sonnet 4 / GPT-4o / Groq Llama 3.1-8B
- **Monorepo**: Turborepo
