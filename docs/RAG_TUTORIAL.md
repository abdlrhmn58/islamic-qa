# RAG Data Setup Tutorial

كيفية تحضير البيانات الإسلامية وإدخالها في Qdrant.

---

## الخطوات الأربع (pipeline)

```
data/raw/          →  clean-data.ts  →  data/processed/cleaned/
                   →  chunk-data.ts  →  data/processed/chunks/
                   →  embed-data.ts  →  data/processed/embeddings/
                   →  ingest-data.ts →  Qdrant ✅
```

```bash
# تشغيل كل الخطوات دفعة واحدة
npm run ingest:all

# أو خطوة بخطوة
npm run process:clean
npm run process:chunk
npm run process:embed
npm run ingest:qdrant

# التحقق من النتيجة
npm run verify:qdrant
```

---

## 1. مصادر البيانات

### فتاوى (`data/raw/fatwas/`)

```json
[
  {
    "id": "islamweb_123456",
    "question": "ما حكم صلاة الجمعة للمسافر؟",
    "answer": "ذهب جمهور الفقهاء...",
    "source": "IslamWeb",
    "sourceUrl": "https://islamweb.net/ar/fatwa/123456",
    "category": "fiqh",
    "subcategory": "salah",
    "madhab": "general",
    "date": "2024-01-15",
    "scholar": "لجنة الإفتاء"
  }
]
```

**المصادر المقترحة:**
- IslamWeb — `islamweb.net`
- Dar Al-Ifta المصرية — `dar-alifta.org`
- IslamQA — `islamqa.info`
- Binbaz — `binbaz.org.sa`

---

### أحاديث (`data/raw/hadith/`)

```json
[
  {
    "hadithId": "bukhari_8",
    "collection": "Sahih Bukhari",
    "book": "كتاب الإيمان",
    "chapter": "باب دعاؤكم إيمانكم",
    "number": 8,
    "arabicText": "بُنِيَ الإسلام على خمس...",
    "narratorChain": ["عبد الله بن عمر", "نافع", "مالك"],
    "grade": "Sahih",
    "commentary": "قال ابن حجر في الفتح..."
  }
]
```

**المجموعات المدعومة:**
- صحيح البخاري
- صحيح مسلم
- سنن أبو داود
- سنن الترمذي
- سنن النسائي
- سنن ابن ماجه

---

### كتب (`data/raw/books/`)

```json
[
  {
    "chunkId": "ibn_kathir_fatiha_001",
    "bookTitle": "تفسير ابن كثير",
    "author": "ابن كثير",
    "chapter": "سورة الفاتحة",
    "text": "بسم الله الرحمن الرحيم...",
    "page": 1,
    "madhab": "hanbali"
  }
]
```

---

## 2. خطوات الـ Pipeline

### Step 1 — `clean-data.ts`

يُنظّف النصوص:
- يحذف HTML tags
- يُزيل التشكيل والتطويل
- ينظّم أحرف الألف والهمزة
- يتخطى الإدخالات القصيرة (أقل من 20 حرف عربي)

**Output:** `data/processed/cleaned/{fatwas,hadith,books}.json`

---

### Step 2 — `chunk-data.ts`

يقسّم النصوص الطويلة:

| النوع | الاستراتيجية | الحد الأقصى |
|-------|-------------|-------------|
| فتاوى | يحافظ على Q+A معاً | 700 كلمة |
| أحاديث | حديث واحد = chunk واحد | 1000 كلمة |
| كتب | تقطيع جملة-بجملة | 600 كلمة |

**Output:** `data/processed/chunks/all-chunks.json`

---

### Step 3 — `embed-data.ts`

يولّد الـ embeddings:
- **Model:** `text-embedding-3-small` (1536 dims)
- **تكلفة:** ~$0.02 لكل مليون token
- **Batches:** 100 chunk في كل طلب، 500ms بين الـ batches
- **استئناف تلقائي:** لو انقطع الاتصال، يكمل من حيث توقف

**Output:** `data/processed/embeddings/all-embedded.jsonl`

---

### Step 4 — `ingest-data.ts`

يرفع إلى Qdrant:
- **500 نقطة** في كل batch
- **Checkpoint** يحفظ التقدم لو انقطع
- **Upsert** — يُحدّث النقاط الموجودة بدل التكرار

---

## 3. التكاليف المتوقعة

| البيانات | الحجم المتوقع | Embedding Cost |
|---------|--------------|----------------|
| 100K فتوى | ~120K chunk | ~$2.40 |
| 30K حديث | ~35K chunk | ~$0.70 |
| 500K صفحة كتاب | ~200K chunk | ~$4.00 |
| **المجموع** | **~355K chunk** | **~$7.10** |

> تُنفَّذ مرة واحدة فقط — لا تكلفة متكررة.

---

## 4. استكشاف الأخطاء

**"Qdrant connection failed"**
```bash
# تحقق من المتغيرات
echo $QDRANT_URL
echo $QDRANT_API_KEY
# تأكد أن Docker يعمل
docker-compose ps
```

**"OpenAI rate limit"**
```
الحل: زد DELAY_MS في embed-data.ts من 500ms إلى 1000ms
```

**"Out of memory"**
```bash
# قلّل الـ batch size
# في embed-data.ts: غيّر BATCH_SIZE من 100 إلى 50
```

**الاستئناف بعد انقطاع**
```bash
# كل script تدعم الاستئناف تلقائياً — أعد تشغيل نفس الأمر
npm run process:embed   # يتخطى الـ chunks المُعالَجة
npm run ingest:qdrant   # يتخطى الـ points المرفوعة
```

---

## 5. التحقق من الجودة

```bash
npm run verify:qdrant
```

يفحص:
1. عدد النقاط في الـ collection
2. جودة نتائج البحث لـ 3 استعلامات نموذجية
3. فلاتر المذاهب الأربعة

نتيجة ناجحة:
```
✅ 355,000 points in "islamic_qa"
✅ "حكم صلاة الجمعة" → 5 results (top score: 0.891)
✅ "فضل قراءة القرآن" → 5 results (top score: 0.876)
✅ "صحيح البخاري الصلاة" → 5 results (top score: 0.903)
✅ hanafi: 3 results
✅ maliki: 2 results
...
```
