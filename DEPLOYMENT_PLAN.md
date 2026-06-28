# 🚀 خطة الـ Deployment — Islamic Q&A (Portfolio / أقل تكلفة ممكنة)

> الهدف: نشر المشروع كـ **portfolio** بأقل تكلفة ممكنة (≈ صفر للبنية التحتية).
> آخر تحديث: 2026-06-28

---

## 1. ملخص المعمارية (Architecture)

المشروع عبارة عن خدمتين منفصلتين + خدمات سحابية:

| المكوّن | التقنية | الدور |
|---------|---------|-------|
| **Frontend** | Next.js 16 (`apps/web`) | الواجهة + auth + proxy للـ backend |
| **Backend** | FastAPI (`islamic_qa_api`) | الـ orchestration + RAG + safety |
| **Vector DB** | Qdrant | مصدر الـ RAG والاستشهادات ⚠️ **ضروري** |
| **Cache** | Redis | caching + rate-limit + history ✅ **اختياري** |
| **DB + Auth** | Supabase | المستخدمين + المحادثات |
| **LLM APIs** | Anthropic / OpenAI / Groq | توليد الإجابات + safety + embeddings |

**نقطة مهمة:** الـ Frontend بيكلّم الـ Backend عن طريق proxy واحد:
`apps/web/app/api/ask/route.ts` → `PYTHON_BACKEND_URL/api/ask`
محمي بـ `INTERNAL_API_KEY` (secret مشترك بين الخدمتين).

---

## 2. اكتشافات من الكود (مهمة للتكلفة)

### ✅ Redis اختياري بالكامل
كل دوال `cache.py` فيها `try/except` بترجع قيمة آمنة عند الفشل:
- بدون Redis: لا يوجد caching، لا rate-limiting، لا cost-guard، لا short-term history.
- التطبيق **بيشتغل عادي** — والمحادثات بتتحفظ في Supabase مش Redis.
- **القرار:** نضيف Upstash free tier (سهل ومجاني) عشان نكسب الـ caching، أو نسيبه فاضي مؤقتاً.

### ⚠️ Qdrant ضروري
`rag/search.py` بيرجّع `[]` عند الفشل → يعني إجابات بدون مصادر = المشروع يفقد قيمته.
لازم Qdrant Cloud (free tier 1GB).

### ⚠️ الـ Embeddings مربوطة بـ OpenAI
`rag/embeddings.py` بيستخدم `text-embedding-3-small @ 1024 dims`.
الـ vectors المخزّنة اتعملت بنفس الموديل → **لازم نفس الموديل وقت السؤال** وإلا النتائج تبقى غلط.
يعني OpenAI account مموّل (الحد الأدنى ~$5) مطلوب. تكلفة كل سؤال ≈ $0.00002 (مهملة).

---

## 3. اختيار المنصّات (كلها free tier)

| الخدمة | المنصّة | الحدود المجانية | كارت ائتمان؟ |
|--------|---------|------------------|---------------|
| Frontend | **Vercel** (Hobby) | غير محدود تقريباً للبورتفوليو | ❌ لا |
| Backend | **Render** (Free Web Service) | 750 ساعة/شهر، ينام بعد 15 دقيقة خمول | ❌ لا |
| Vector DB | **Qdrant Cloud** | 1 cluster / 1GB | ❌ لا |
| Cache | **Upstash Redis** | 10k أمر/يوم | ❌ لا |
| DB + Auth | **Supabase** (موجود) | 500MB + 50k MAU | ❌ لا |

**بديل للـ Backend بدون cold-start:** Fly.io (يحتاج كارت للتفعيل بس مجاني ضمن الحد).
**عيب Render free:** أول طلب بعد خمول = ~50 ثانية (cold start). الحل في القسم 9.

---

## 4. التكلفة الحقيقية (بصراحة)

| البند | التكلفة |
|------|---------|
| كل البنية التحتية (Vercel + Render + Qdrant + Upstash + Supabase) | **$0 / شهر** |
| OpenAI (embeddings) | ~$5 مرة واحدة لتفعيل الحساب، ثم سنتات |
| Anthropic + Groq (التوليد) | حسب الاستخدام — لبورتفوليو = أقل من $1–2/شهر |

**الخلاصة:** البنية مجانية. الوحيد اللي بيكلّف هو استدعاءات الـ LLM، وهي زهيدة جداً لحركة بورتفوليو، ومحمية بـ `DAILY_COST_LIMIT_USD`.

---

## 5. التحضير قبل النشر (Pre-deploy)

### 5.1 توليد المفاتيح السرّية
```powershell
python -c "import secrets; print('INTERNAL:', secrets.token_urlsafe(32))"
python -c "import secrets; print('ADMIN:', secrets.token_urlsafe(32))"
```

### 5.2 خفض حد التكلفة اليومي (أمان)
في الـ env المنشور: `DAILY_COST_LIMIT_USD=2` (بدل 50) كحماية لبورتفوليو.

### 5.3 التأكد إن `.env` و `.env.local` في `.gitignore`
لا تُرفع المفاتيح أبداً على Git.

---

## 6. خطوات النشر بالترتيب

### الخطوة 1 — Qdrant Cloud (الأساس)
1. حساب على `cloud.qdrant.io` → إنشاء free cluster.
2. خُد `QDRANT_URL` + `QDRANT_API_KEY`.
3. **نقل البيانات** من Qdrant المحلي للسحابي:
   - الأسهل: استخدام snapshot (تصدير من المحلي → استيراد للسحابي)، أو
   - إعادة تشغيل سكربت الـ ingestion مع توجيه `QDRANT_URL` للسحابي.
4. تأكد إن الـ collection اسمها `islamic_qa` وفيها البيانات.

### الخطوة 2 — Upstash Redis (اختياري لكن مفضّل)
1. حساب على `upstash.com` → Create Redis Database.
2. خُد الـ `rediss://...` URL + الـ token.
3. هيتحطّوا في env الـ backend: `REDIS_URL` + `REDIS_TOKEN`.

### الخطوة 3 — Supabase (موجود بالفعل)
1. التأكد إن كل الـ migrations متطبّقة على المشروع المنشور.
2. ⚠️ تطبيق migration `qa_logs` الناقصة (المعلّقة من قبل).
3. التأكد إن RLS policies مفعّلة على كل الجداول.

### الخطوة 4 — Backend على Render
1. ربط الـ Git repo بـ Render → New Web Service.
2. **Root Directory:** `islamic_qa_api`
3. **Build Command:** `pip install -r requirements.txt`
4. **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. **Environment Variables** (كلها من `.env.example`):
   ```
   NODE_ENV=production
   ANTHROPIC_API_KEY=...
   OPENAI_API_KEY=...
   GROQ_API_KEY=...
   QDRANT_URL=...            (من الخطوة 1)
   QDRANT_API_KEY=...
   QDRANT_COLLECTION_NAME=islamic_qa
   NEXT_PUBLIC_SUPABASE_URL=...
   SUPABASE_SERVICE_ROLE_KEY=...
   REDIS_URL=...            (من الخطوة 2، أو سيبه فاضي)
   REDIS_TOKEN=...
   INTERNAL_API_KEY=...     (من 5.1 — لازم يطابق Vercel)
   ADMIN_API_KEY=...
   DAILY_COST_LIMIT_USD=2
   NEXT_PUBLIC_APP_URL=https://<your-app>.vercel.app
   ```
6. بعد النشر، خُد رابط الـ backend: `https://<service>.onrender.com`

### الخطوة 5 — Frontend على Vercel
1. ربط نفس الـ repo → New Project.
2. ⚠️ **مشكلة الـ monorepo:** الـ web بيعتمد على `@islamic-qa/shared` (workspace).
   - الحل: **Root Directory = جذر الريبو** (مش `apps/web`)، و Build Command يبني الـ web.
   - أو التأكد إن package الـ shared متبنية ومتاحة وقت الـ build.
3. **Environment Variables:**
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   PYTHON_BACKEND_URL=https://<service>.onrender.com   (من الخطوة 4)
   INTERNAL_API_KEY=...      (نفس اللي في Render بالظبط)
   NEXT_PUBLIC_APP_URL=https://<your-app>.vercel.app
   NODE_ENV=production
   ```
4. Deploy → خُد رابط Vercel.

### الخطوة 6 — الربط النهائي
1. رجّع رابط Vercel الحقيقي في `NEXT_PUBLIC_APP_URL` على **الخدمتين** (Render + Vercel) ثم redeploy.
2. السبب: الـ middleware بيتحقق من الـ origin مقابل `APP_URL` في production (CORS).

---

## 7. التحقق بعد النشر (Smoke Test)
1. فتح `https://<your-app>.vercel.app/ar/chat`.
2. سؤال عادي → التأكد من ظهور إجابة + استشهادات.
3. سؤال حساس (طلاق/ميراث) → التأكد من ظهور تنبيه "الرجوع لعالم مختص".
4. تسجيل دخول → التأكد إن المحادثة بتتحفظ وتظهر في الـ sidebar.
5. فحص `https://<service>.onrender.com/api/health`.

---

## 8. نقاط حرجة (Gotchas)
- **تطابق `INTERNAL_API_KEY`** بين Vercel و Render — أي اختلاف = 403 على كل الأسئلة.
- **في production الـ backend fail-closed:** لو `INTERNAL_API_KEY` فاضي → بيرفض كل الطلبات.
- **`NEXT_PUBLIC_APP_URL`** لازم يطابق رابط Vercel بالظبط وإلا CORS هيرفض.
- **الـ monorepo workspace dependency** أكبر فخ في نشر Vercel — يتعامل معاه في الخطوة 5.
- **نفس embedding model** (`text-embedding-3-small`) لازم يفضل ثابت وإلا الـ RAG يبوظ.

---

## 9. حل مشكلة الـ Cold Start (Render free)
الـ backend بينام بعد 15 دقيقة خمول → أول سؤال بعدها بطيء (~50s).
**الحل المجاني:** cron pinger (مثلاً `cron-job.org`) يضرب `/api/health` كل 10 دقايق.
- يبقي الخدمة صاحية أثناء ساعات العرض.
- 750 ساعة/شهر تكفي لخدمة واحدة شبه دائمة.

---

## 10. خطوات مستقبلية (اختياري)
- Custom domain مجاني على Vercel.
- Sentry free tier للـ error monitoring (`SENTRY_DSN` موجود في config).
- لو حبيت تشيل OpenAI تماماً: إعادة عمل embeddings بموديل HF مجاني (تغيير كبير — re-ingest كامل).
