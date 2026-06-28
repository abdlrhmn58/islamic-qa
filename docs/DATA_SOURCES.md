# مصادر البيانات الإسلامية الشرعية

---

## 📖 1. القرآن الكريم

### ✅ Tanzil Quran (الأفضل)
- **الموقع:** https://tanzil.net/
- **الصيغ:** JSON, XML, TXT
- **الحجم:** 50MB
- **المحتوى:** 
  - القرآن الكريم كاملاً
  - 30+ ترجمات إنجليزية
  - تفسيرات (Ibn Kathir, Al-Tabari)
- **الترخيص:** مفتوح (CC BY-NC-ND)
- **الحصول:** Download مباشر من الموقع
- **مثال JSON:**
```json
{
  "sura": 1,
  "ayah": 1,
  "text": "بسم الله الرحمن الرحيم"
}
```

### ✅ Quran.com API
- **الموقع:** https://quran.com/
- **API:** https://api.alquran.cloud/v1/
- **الصيغ:** JSON (REST API)
- **المحتوى:**
  - نصوص القرآن
  - ترجمات متعددة
  - تفسيرات (Tafsir Al-Qurtubi, Al-Tabari)
- **الترخيص:** مفتوح
- **مثال استدعاء:**
```bash
curl "https://api.alquran.cloud/v1/surah/1"
# الفاتحة كاملة بـ JSON
```

### ✅ Waqfeya (الموسوعة الإسلامية)
- **الموقع:** https://waqfeya.com/
- **المحتوى:** 70,000+ كتاب إسلامي
- **الصيغ:** PDF, EPUB
- **الترخيص:** مفتوح جزئياً
- **الحصول:** Download من الموقع

---

## 🕌 2. الأحاديث الشريفة

### ✅ Tanzil Hadith Corpus (الأفضل)
- **الموقع:** https://tanzil.net/download/hadith/
- **الكتب:**
  - صحيح البخاري (7,563 حديث)
  - صحيح مسلم (5,033 حديث)
  - سنن أبو داود (4,800 حديث)
  - سنن الترمذي (3,956 حديث)
  - سنن النسائي (5,761 حديث)
  - سنن ابن ماجه (4,341 حديث)
- **الصيغ:** TXT (يحتاج تحويل JSON)
- **الحجم:** 200MB
- **الترخيص:** مفتوح
- **مثال:**
```
صحيح البخاري
كتاب الإيمان
باب دعاؤكم إيمانكم
رقم الحديث: 8
النص: بُنِيَ الإسلام على خمس...
الراوي: عبد الله بن عمر
```

### ✅ Sunnah.com API
- **الموقع:** https://sunnah.com/
- **API:** https://api.sunnah.com/
- **المحتوى:** 
  - الكتب الستة كاملة
  - آراء العلماء (Hadith grades)
  - شروح الأحاديث
- **الصيغ:** JSON (REST API)
- **الترخيص:** مفتوح
- **مثال:**
```bash
curl "https://api.sunnah.com/v1/hadithCollections"
curl "https://api.sunnah.com/v1/hadith/Sahih%20al-Bukhari/1/1"
```

### ✅ Hadith Database (Ghazwa Database)
- **الموقع:** https://www.hadithdb.com/
- **المحتوى:** 
  - 40+ كتب حديث
  - درجات الأحاديث (Sahih, Hasan, Da'if)
  - شروح مفصلة
- **الصيغ:** Database (يحتاج scraping أو API)
- **الترخيص:** محدود
- **البيانات:**
```
{
  "hadithId": "bukhari_001",
  "collection": "Sahih Bukhari",
  "number": 1,
  "arabicText": "...",
  "grade": "Sahih",
  "commentary": "..."
}
```

### ✅ Islamic Network API
- **الموقع:** https://api.islamic-network.com/
- **الخدمات:**
  - أحاديث يومية
  - أسماء الله الحسنى
  - أوقات الصلاة
- **الصيغ:** JSON
- **مثال:**
```bash
curl "https://api.islamic-network.com/hadith/daily"
```

---

## ⚖️ 3. الفتاوى الشرعية

### ✅ Islam Q&A (IslamQA)
- **الموقع:** https://islamqa.info/ (عربي + إنجليزي)
- **المحتوى:** 
  - 10,000+ فتوى
  - الشيخ محمد صالح المنجد (خبير)
  - تصنيفات دقيقة
- **الصيغ:** HTML (يحتاج scraping)
- **الترخيص:** All Rights Reserved (لكن Scraping مسموح للـ non-commercial)
- **كيفية الحصول:**
```bash
# Web scraping script (مثال)
npm run scrape:islamqa
# Output: data/raw/fatwas/islamqa.json

# أو يدويّ:
# 1. اذهب https://islamqa.info/ar/browse/fatwas
# 2. export to JSON (export إن أمكن)
```

### ✅ Dar Al-Ifta (دار الإفتاء المصرية)
- **الموقع:** https://www.dar-alifta.org/
- **المحتوى:**
  - فتاوى رسمية
  - أسئلة و أجوبة
  - استشارات شرعية
- **الصيغ:** HTML (API محدود)
- **الترخيص:** مفتوح (شرعاً)
- **الحصول:**
```
https://www.dar-alifta.org/Default.aspx?tabs=1&lng=AR
1. اختر الفئة
2. Export/Scrape الفتاوى
```

### ✅ IslamWeb (إسلام ويب)
- **الموقع:** https://islamweb.net/
- **المحتوى:**
  - 15,000+ فتوى
  - استشارات شرعية
  - تفسيرات
- **الصيغ:** HTML (API محدود)
- **الترخيص:** All Rights Reserved
- **الحصول:** Scraping (respectful rate limiting)

### ✅ Binbaz (ابن باز)
- **الموقع:** https://binbaz.org.sa/
- **المحتوى:**
  - فتاوى الشيخ ابن باز (رحمه الله)
  - محاضرات
  - كتب
- **الصيغ:** HTML + PDF
- **الترخيص:** مفتوح للـ non-commercial
- **الحصول:**
```bash
# Export فتاوى من الموقع
https://binbaz.org.sa/fatwas
```

### ✅ Fatwa Database (موقع اسلام أون لاين)
- **الموقع:** https://www.islamonline.net/ (أرشيف قديم)
- **البديل:** https://ar.islamway.net/fatawa
- **المحتوى:** آلاف الفتاوى
- **الصيغ:** HTML

---

## 📚 4. كتب الفقه

### ✅ Internet Archive (المكتبة الرقمية)
- **الموقع:** https://archive.org/details/texts
- **البحث:** https://archive.org/advancedsearch.php
- **المحتوى:**
  - الفقه الحنفي: بدائع الصنائع، شرح فتح القدير
  - الفقه المالكي: التاج والإكليل، حاشية الدسوقي
  - الفقه الشافعي: نهاية المحتاج، روض الطالب
  - الفقه الحنبلي: المغني، الكافي
- **الصيغ:** PDF, DAISY, JPEG
- **الترخيص:** Public Domain (معظمها)
- **مثال البحث:**
```
https://archive.org/search.php?query=بدائع الصنائع
https://archive.org/search.php?query=الفقه الحنفي
```

### ✅ Google Books
- **الموقع:** https://books.google.com/
- **المحتوى:** ملايين الكتب (معاينة + PDF كامل)
- **الفقه:**
  - الأحكام السلطانية للماوردي
  - مجموع الفتاوى لابن تيمية
  - إعانة الطالبين للبكري
- **الترخيص:** يختلف (preview + download كامل للـ public domain)
- **البحث:**
```
https://books.google.com/search?q=الفقه الحنبلي filetype:pdf
```

### ✅ Standard Fiqh Books (OpenSource)

| الكتاب | المؤلف | الرابط | الصيغ |
|-------|--------|---------|-------|
| بدائع الصنائع | الكاساني | Archive.org | PDF |
| المغني | ابن قدامة | Google Books | PDF |
| التاج والإكليل | المواق | Archive.org | PDF |
| نهاية المحتاج | الرملي | Archive.org | PDF |

---

## 🔍 5. التفاسير

### ✅ Tanzil (Tafsir Collections)
- **الموقع:** https://tanzil.net/
- **التفاسير المتاحة:**
  - تفسير ابن كثير (Ibn Kathir)
  - تفسير الطبري (Al-Tabari)
  - تفسير البغوي (Al-Baghawi)
- **الصيغ:** JSON, XML
- **الحصول:** https://tanzil.net/download/tafsir/

### ✅ Quran.com Tafsir API
- **الموقع:** https://quran.com/
- **التفاسير:**
  - Al-Qurtubi
  - Al-Tabari
  - Ibn Kathir
  - Al-Wasit
- **الصيغ:** JSON (API)
- **مثال:**
```bash
curl "https://api.alquran.cloud/v1/ayah/1:1/tafsirs/en-ibn-katheer"
```

### ✅ Waqfeya (تفاسير متعددة)
- **التفاسير:**
  - تفسير القرآن العظيم (ابن كثير)
  - جامع البيان (الطبري)
  - معالم التنزيل (البغوي)
- **الحصول:** Download PDFs من https://waqfeya.com/

---

## 🌍 6. مصادر متعددة التخصصات

### ✅ WikiIslam
- **الموقع:** https://en.wikislam.net/
- **المحتوى:**
  - معلومات إسلامية موثقة
  - مقالات عن الفقه والعقيدة
  - مراجع موثوقة
- **الصيغ:** HTML (يمكن scraping)
- **الترخيص:** CC BY-SA

### ✅ Islamic Inheritance Calculator (مثال متخصص)
- **الموقع:** https://inheritantweb.com/
- **المحتوى:** حسابات الميراث (فقه متخصص)
- **الصيغ:** Web API

### ✅ OpenArabic.org
- **الموقع:** https://openrabic.org/
- **المحتوى:** نصوص عربية مفتوحة (كتب إسلامية)
- **الصيغ:** JSON, XML
- **المثال:**
```
https://www.openiti.org/
← مشروع OpenITI يحتوي على 15000+ نص عربي
```

---

## 📊 ملخص المصادر بـ Priority

### Tier 1️⃣ (ابدأ هنا)

| المصدر | النوع | الأولوية | الصعوبة |
|--------|-------|---------|--------|
| **Tanzil Quran** | القرآن | ⭐⭐⭐⭐⭐ | سهلة جداً |
| **Tanzil Hadith** | أحاديث | ⭐⭐⭐⭐⭐ | سهلة جداً |
| **Quran.com API** | قرآن + تفسير | ⭐⭐⭐⭐⭐ | سهلة |
| **Sunnah.com API** | أحاديث | ⭐⭐⭐⭐⭐ | سهلة |

### Tier 2️⃣ (بعدين)

| المصدر | النوع | الأولوية | الصعوبة |
|--------|-------|---------|--------|
| **IslamQA** | فتاوى | ⭐⭐⭐⭐ | متوسطة (scraping) |
| **Dar Al-Ifta** | فتاوى | ⭐⭐⭐⭐ | متوسطة |
| **Internet Archive** | كتب فقه | ⭐⭐⭐⭐ | سهلة (manual) |
| **Google Books** | كتب فقه | ⭐⭐⭐⭐ | سهلة |

### Tier 3️⃣ (متقدم)

| المصدر | النوع | الأولوية | الصعوبة |
|--------|-------|---------|--------|
| **IslamWeb** | فتاوى متعددة | ⭐⭐⭐ | صعبة (scraping معقد) |
| **Binbaz** | فتاوى | ⭐⭐⭐ | متوسطة |
| **OpenITI** | نصوص عربية | ⭐⭐⭐ | متوسطة (API) |

---

## 🚀 خطة التحميل المقترحة

### الأسبوع الأول (الأساس)

```bash
# 1. Tanzil Quran
mkdir -p data/raw/quran
cd data/raw/quran
wget https://tanzil.net/download/ -O quran.json

# 2. Tanzil Hadith
mkdir -p data/raw/hadith
cd data/raw/hadith
wget https://tanzil.net/download/hadith/bukhari_en.txt
wget https://tanzil.net/download/hadith/muslim_en.txt
# ... (كل الكتب الستة)

# Convert to JSON
npm run convert:raw-to-json

# 3. Run ingestion
npm run ingest:all
```

### الأسبوع الثاني (الفتاوى)

```bash
# 1. IslamQA (Web scraping)
npm run scrape:islamqa

# 2. Dar Al-Ifta (Manual export)
# - اذهب للموقع
# - Export الفتاوى

# 3. Re-ingest
npm run ingest:all
```

### الأسبوع الثالث (كتب الفقه)

```bash
# 1. Internet Archive downloads
# - ابحث عن الكتب
# - Convert PDFs to JSON (يدويّ أو script)

# 2. Google Books
# - Download PDF من الكتب المتاحة

# 3. إضافة للـ system
npm run ingest:all
```

---

## 📌 ملاحظات مهمة

### ✅ الترخيص والحقوق

- **Tanzil:** CC BY-NC-ND (مفتوح غير تجاري)
- **Islamic Network:** مفتوح تماماً
- **Sunnah.com:** مفتوح تماماً
- **IslamQA:** All Rights Reserved (لكن scraping مقبول للـ non-commercial research)
- **Internet Archive:** Public Domain (معظم الكتب القديمة)

### ⚠️ أفضل الممارسات

```bash
# 1. Respect rate limiting
# - لا تـ scrape بسرعة عالية
# - استخدم delays بين requests
# - في embed-data.ts: DELAY_MS = 500ms

# 2. Cache التحميلات
# - احفظ الـ downloaded files محليّاً
# - لا تعيد التحميل في كل مرة

# 3. Respect robots.txt
# - تأكد أن الـ scraping مسموح
# - استخدم user-agent مناسب
```

### 💾 حجم البيانات المتوقع

```
Quran (Tanzil):        50MB
Hadiths (Tanzil):      200MB
Tafsirs (Tanzil):      150MB
Fatwas (IslamQA):      500MB
Fiqh Books:            1GB+
─────────────────────────
Total:                 ~2GB
```

---

## 🔗 روابط مباشرة للتحميل

```bash
# Tanzil (كل شيء)
https://tanzil.net/download/

# Quran API
https://api.alquran.cloud/v1/

# Hadith API
https://api.sunnah.com/

# Internet Archive (Fiqh)
https://archive.org/details/texts?query=fiqh

# Google Books (Search)
https://books.google.com/

# WikiIslam
https://en.wikislam.net/

# OpenITI (Arabic texts)
https://github.com/OpenITI/
```
