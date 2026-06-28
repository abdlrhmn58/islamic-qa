# خطة هجرة الـ Backend إلى Python — Migration Plan

> آخر تحديث: 2026-06-02
> الهدف: تحويل كل الـ backend لـ Python (FastAPI) وإبقاء Next.js كـ UI فقط

---

## القرار المعماري

**الطريقة المختارة: BFF Proxy Pattern (الخيار 1)**

```
Browser ──→ Next.js (UI + proxy) ──→ FastAPI (Python) ──→ Qdrant/Redis/Supabase
            [عام، مكشوف]              [خاص، شبكة داخلية]
```

### لماذا هذا الخيار؟

| المعيار | التقييم |
|---------|---------|
| تغيير الـ UI | صفر — يفضل زي ما هو |
| كشف الـ backend | ❌ مخفي تماماً (شبكة داخلية) |
| CORS | ✅ مش محتاجه (same-origin) |
| الأمان | ✅ طبقة الحماية تفضل في Next.js |
| التوافق مع SECURITY.md | ✅ كامل |
| الـ migration | تدريجي وآمن |
| عدد الخدمات | 2 (Next.js + Python) |

### الخيارات الأخرى وسبب رفضها

**الخيار 2 — Next.js Static + نداء مباشر لـ FastAPI**
- الـ backend URL مكشوف في المتصفح
- CORS إجباري ومعقد
- كل الحماية لازم تتنقل لـ Python (يهدر شغل SECURITY.md)

**الخيار 3 — حذف Next.js نهائياً**
- إعادة كتابة كاملة للـ UI
- مجهود ضخم بدون فائدة تذكر

---

## المعمارية المستهدفة

```
┌─────────────────────────────────────────────┐
│ Browser                                     │
└───────────────────┬─────────────────────────┘
                    │ HTTPS (same-origin)
┌───────────────────▼─────────────────────────┐
│ Next.js  (الطبقة العامة)                    │
│  • UI components (بدون تغيير)               │
│  • middleware: auth + CORS + rate limit     │
│  • /api/ask  →  proxy رفيع                  │
│  • X-Internal-Key على الطلبات الداخلية      │
└───────────────────┬─────────────────────────┘
                    │ HTTP داخلي + X-Internal-Key
┌───────────────────▼─────────────────────────┐
│ FastAPI  (الطبقة الخاصة — Python)           │
│  • orchestrator                             │
│  • safety agent                             │
│  • 5 workflows + hybrid router              │
│  • RAG (search + rerank)                    │
│  • LLM router (Claude + GPT + Groq)         │
└──────┬──────────┬──────────┬────────────────┘
       │          │          │
   ┌───▼───┐  ┌───▼───┐  ┌───▼─────┐
   │Qdrant │  │ Redis │  │Supabase │
   └───────┘  └───────┘  └─────────┘
```

---

## خريطة تحويل الـ Packages

| TypeScript (حالياً) | Python (الهدف) | المكتبات |
|---------------------|----------------|----------|
| `@islamic-qa/config` | `config.py` | `pydantic-settings` |
| `@islamic-qa/shared` | `core/` | `structlog` + `pydantic` |
| `@islamic-qa/llm` | `llm/` | `anthropic` + `openai` + `groq` |
| `@islamic-qa/rag` | `rag/` | `qdrant-client` + `openai` |
| `@islamic-qa/database` | `db/` | `supabase` |
| `@islamic-qa/workflows` | `workflows/` | — |
| `@islamic-qa/agents` | `agents/` | — |
| `@islamic-qa/monitoring` | `monitoring/` | `httpx` |

> نقطة مهمة: الـ Qdrant والـ Redis والـ Supabase **نفسهم** — مفيش هجرة بيانات.
> بس الكود اللى بيكلمهم بيتغير.

---

## هيكل مشروع Python

```
islamic_qa_api/
├── main.py                    ← FastAPI app
├── config.py                  ← env (Pydantic Settings)
├── core/
│   ├── logger.py
│   ├── errors.py
│   └── schemas.py             ← validation models
├── routers/
│   ├── ask.py                 ← POST /api/ask
│   ├── health.py
│   └── metrics.py             ← GET /api/metrics (admin)
├── agents/
│   ├── orchestrator.py
│   └── safety_agent.py
├── workflows/
│   ├── router.py              ← hybrid routing (راجع القسم التالي)
│   ├── fast_path.py
│   ├── standard_path.py
│   ├── parallel_comparison.py
│   ├── chain_verification.py
│   └── refuse_path.py
├── rag/
│   ├── search.py
│   ├── reranker.py
│   └── embeddings.py
├── llm/
│   ├── router.py
│   ├── cache.py               ← Redis (نفس المفاتيح)
│   └── providers/
│       ├── claude.py
│       ├── openai.py
│       └── groq.py
├── db/
│   └── queries.py
├── monitoring/
│   ├── errors.py
│   └── metrics.py
├── requirements.txt
└── Dockerfile
```

---

## ترقية الـ Router — Hybrid Pattern ⭐

> هذه الترقية مدموجة في المرحلة 2 كتحسين أساسي على الـ router الحالي.

### المشكلة في الـ router الحالي

```
regex فقط → يمسك صياغات محددة → أي صياغة مختلفة تفوت لـ standard_path
```

مثال يفوت:
```
"ما حكم التحقق من صحة حديث بدون سند؟"
  → المفروض: chain_verification
  → الواقع: standard_path  ❌ (مفيش كلمة "هل هذا الحديث" بالظبط)
```

### الحل: Hybrid (regex + LLM Classifier)

```
السؤال
  ↓
طبقة 1: regex سريعة (للحالات الواضحة)
  → مطابقة؟  ← نعم → workflow مباشرة (مجاني + فوري)
              ← لا  ↓
طبقة 2: LLM classifier
  → Claude يصنّف السؤال (max_tokens=10, temp=0)
  → تكلفة ~$0.001 لكل سؤال
  → دقة عالية مهما اختلفت الصياغة
```

### ليه Hybrid مش LLM لوحده؟

```
regex     → يغطي 60-70% من الأسئلة الواضحة  → مجاني وفوري
LLM       → يغطي الـ 30% الغامضة            → دقيق
──────────────────────────────────────────────
النتيجة   → أرخص + أسرع + أدق
```

---

## خطة التنفيذ بالمراحل

### المرحلة 0 — تجهيز مشروع Python

```
- أنشئ مجلد islamic_qa_api/ جنب apps/ و packages/
- ثبّت: fastapi, uvicorn[standard], anthropic, openai,
        groq, qdrant-client, redis[asyncio], supabase,
        pydantic-settings, httpx, structlog
- انقل config + env
  (نفس متغيرات Zod بالأسماء دي في Pydantic Settings)
- انقل core: logger, errors, schemas
```

### المرحلة 1 — طبقة البيانات (Infra)

```
- llm/providers/: claude.py, openai.py, groq.py
  (استخدم async clients: AsyncAnthropic, AsyncOpenAI)
- llm/router.py: نفس منطق routeLLM + provider fallback
- llm/cache.py: redis.asyncio
  (نفس مفاتيح Redis: qa:, history:, rate:, spend:)
- rag/embeddings.py: text-embedding-3-small @ 1024 dims
- rag/search.py: qdrant-client (نفس collection اسمه islamic_qa)
- rag/reranker.py: نفس المعادلة 0.7/0.3 + threshold 0.80
- db/queries.py: supabase-py
```

> تأكيد: مفاتيح Redis ومعرّفات Qdrant لازم تكون نفسها بالظبط
> عشان الـ cache الحالي يفضل شغال أثناء الـ migration.

### المرحلة 2 — منطق العمل

```
- agents/safety_agent.py:
    نفس الطبقتين (keyword pre-check + Claude classifier)
    نفس قائمة DANGEROUS_KEYWORDS_AR

- workflows/fast_path.py, standard_path.py:
    نفس system prompts بالعربية
    نفس buildSearchQuery (query expansion للـ follow-ups)

- workflows/parallel_comparison.py:
    asyncio.gather بدل Promise.all (نفس المنطق)

- workflows/chain_verification.py, refuse_path.py

- workflows/router.py:
    Hybrid pattern ⭐ (راجع القسم السابق)

- agents/orchestrator.py:
    نفس التسلسل:
    cache → safety → route → workflow → save → track
```

### المرحلة 3 — FastAPI Endpoints

```
- POST /api/ask:
    نفس input schema (question, madhab, language, conversationId)
    نفس output schema (answer, citations, workflow, metadata)
    يتحقق من X-Internal-Key

- GET /api/health:
    يتحقق من Redis + Qdrant + Supabase

- GET /api/metrics:
    يتحقق من X-Admin-Key (من SECURITY.md)
    نفس getMetricsSummary

- فعّل Swagger UI على /docs (تلقائي مع FastAPI)
```

### المرحلة 4 — تحويل Next.js لـ Proxy

```
- apps/web/app/api/ask/route.ts:
    من 165 سطر business logic
    → ~20 سطر proxy فقط
    يضيف: X-Internal-Key: process.env.INTERNAL_API_KEY

- أضف متغير بيئة:
    PYTHON_BACKEND_URL=http://localhost:8000
    INTERNAL_API_KEY=<secret مشترك>

- الـ UI components:
    ChatInterface.tsx  → بدون أي تغيير
    MessageList.tsx    → بدون أي تغيير

- middleware.ts يفضل يشيل:
    auth + rate limit + CORS + security headers
```

### المرحلة 5 — Cutover + تنظيف

```
- شغّل الخدمتين بالتوازي واختبر:
    [ ] fast_path
    [ ] standard_path
    [ ] parallel_comparison
    [ ] chain_verification
    [ ] refuse_path
    [ ] conversation memory
    [ ] safety agent

- بعد التأكيد:
    [ ] احذف packages/ الـ TypeScript المنقولة
    [ ] احذف الـ business logic من apps/web/app/api/
    [ ] حدّث الـ deployment (Dockerfile للخدمتين)
    [ ] حدّث turbo.json (اختياري)
```

---

## التكامل مع خطة الأمان (SECURITY.md)

حدود الأمان بتنتقل بنظافة — شغل SECURITY.md لا يضيع.

| الحماية | المكان بعد الـ migration |
|---------|--------------------------|
| المصادقة (auth) | Next.js middleware |
| rate limiting | Next.js → Redis |
| CORS + headers | Next.js |
| حماية الـ metrics | Next.js (X-Admin-Key) + FastAPI |
| cost guard | FastAPI — orchestrator.py |
| prompt hardening | FastAPI — workflows |
| input validation | الاتنين (دفاع طبقي) |

**حماية جديدة يضيفها الـ BFF:**

```
X-Internal-Key بين Next.js و Python:
  → FastAPI يرفض أي طلب مش جاي من Next.js
  → الـ backend مش مكشوف للإنترنت أبداً
  → مهاجم من برّه عمره ما يوصل لـ Python مباشرة
```

---

## Checklist الكامل

```
المرحلة 0 — التجهيز:  ✅ مكتملة
  [x] islamic_qa_api/ project structure
  [x] requirements.txt + virtual env (Python 3.14, وُجدت wheels جاهزة)
  [x] config.py (Pydantic Settings)
  [x] core/: logger, errors, schemas

المرحلة 1 — طبقة البيانات:  ✅ مكتملة
  [x] llm/providers/: claude, openai, groq (async)
  [x] llm/router.py + cache.py (Redis, نفس المفاتيح)
  [x] rag/: embeddings, search, reranker
  [x] db/queries.py (Supabase)

المرحلة 2 — منطق العمل:  ✅ مكتملة
  [x] agents/safety_agent.py
  [x] workflows/fast_path.py
  [x] workflows/standard_path.py
  [x] workflows/parallel_comparison.py (asyncio.gather)
  [x] workflows/chain_verification.py
  [x] workflows/refuse_path.py
  [x] workflows/router.py — Hybrid ⭐
  [x] agents/orchestrator.py

المرحلة 3 — FastAPI Endpoints:  ✅ مكتملة + مُختبرة
  [x] POST /api/ask (+ X-Internal-Key check)
  [x] GET /api/health  ← {"status":"ok","checks":{"redis":"ok","qdrant":"ok"}}
  [x] GET /api/metrics (+ X-Admin-Key)
  [x] Swagger UI على /docs  ← مؤكد

المرحلة 4 — تحويل Next.js:  ✅ مكتملة
  [x] apps/web/app/api/ask/route.ts → proxy (~40 سطر)
  [x] apps/web/app/api/health/route.ts → proxy
  [x] apps/web/app/api/monitoring/metrics/route.ts → proxy
  [x] PYTHON_BACKEND_URL + INTERNAL_API_KEY موجودين في .env.example
  [ ] middleware.ts يفضل شغال (auth + CORS + rate limit)  ← مرحلة 4B مستقبلية
  [x] UI components: لا تغيير

المرحلة 5 — الإغلاق:  ⏳ جزئي
  [x] اختبار كل workflow بمفاتيح API حقيقية — ✅ مكتمل (2026-06-02)
      fast_path     → Groq llama-3.1-8b-instant ✅
      standard_path → Claude fallback (OpenAI key منتهي) ✅
      chain_verification → claude-sonnet-4-6 ✅
      parallel_comparison → claude-sonnet-4-6 (4 مذاهب asyncio.gather) ✅
      refuse_path → 400 DANGEROUS بدون LLM ✅
      safety_agent → keyword + Claude classifier ✅
      conversation memory → Redis history ✅
  [ ] حذف الـ TS packages المنقولة (packages/llm, packages/agents, packages/workflows)
  [ ] Dockerfile للخدمتين
  [ ] تحديث الـ deployment
  [ ] تجديد OpenAI API key (الـ key الحالي منتهي — 401)
```

---

## ترتيب التنفيذ (الاعتماديات)

```
0. config + core
         ↓
1. طبقة البيانات (llm + rag + db)
         ↓
2. workflows + orchestrator
         ↓
3. FastAPI endpoints
         ↓
4. Next.js proxy  ← آخر خطوة بعد ما Python يشتغل بالكامل
         ↓
5. تنظيف وإغلاق
```

---

## ملاحظات مهمة

```
1. نفس .env — لا تغيير في أسماء المتغيرات
2. نفس بيانات Qdrant — لا هجرة مطلوبة
3. نفس Redis keys — الـ cache الحالي يفضل شغال
4. نفس Supabase — الجداول لا تتغير
5. نفس system prompts العربية — انقلهم كـ constants
6. Swagger UI على /docs — مجاني مع FastAPI، مفيد للاختبار
```
