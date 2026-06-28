/**
 * fetch-tafseer.ts
 * Downloads 4 Quran tafseer editions from alquran.cloud (free API)
 * and saves them as structured JSON files ready for chunking.
 *
 * Editions:
 *   ar.ibnikathir  — تفسير ابن كثير
 *   ar.tabari      — تفسير الطبري
 *   ar.muyassar    — تفسير السعدي (الميسر)
 *   ar.qurtubi     — تفسير القرطبي
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR   = path.join(__dirname, "../data/processed");
const BASE_URL  = "https://api.alquran.cloud/v1/quran";

const EDITIONS = [
  { id: "ar.ibnikathir", name: "تفسير ابن كثير",  file: "tafseer_ibn_kathir.json"  },
  { id: "ar.tabari",     name: "تفسير الطبري",     file: "tafseer_tabari.json"      },
  { id: "ar.muyassar",   name: "تفسير السعدي",     file: "tafseer_saadi.json"       },
  { id: "ar.qurtubi",    name: "تفسير القرطبي",    file: "tafseer_qurtubi.json"     },
];

// Surah names for metadata
const SURAH_NAMES: Record<number, string> = {
  1:"الفاتحة",2:"البقرة",3:"آل عمران",4:"النساء",5:"المائدة",
  6:"الأنعام",7:"الأعراف",8:"الأنفال",9:"التوبة",10:"يونس",
  11:"هود",12:"يوسف",13:"الرعد",14:"إبراهيم",15:"الحجر",
  16:"النحل",17:"الإسراء",18:"الكهف",19:"مريم",20:"طه",
  21:"الأنبياء",22:"الحج",23:"المؤمنون",24:"النور",25:"الفرقان",
  26:"الشعراء",27:"النمل",28:"القصص",29:"العنكبوت",30:"الروم",
  31:"لقمان",32:"السجدة",33:"الأحزاب",34:"سبأ",35:"فاطر",
  36:"يس",37:"الصافات",38:"ص",39:"الزمر",40:"غافر",
  41:"فصلت",42:"الشورى",43:"الزخرف",44:"الدخان",45:"الجاثية",
  46:"الأحقاف",47:"محمد",48:"الفتح",49:"الحجرات",50:"ق",
  51:"الذاريات",52:"الطور",53:"النجم",54:"القمر",55:"الرحمن",
  56:"الواقعة",57:"الحديد",58:"المجادلة",59:"الحشر",60:"الممتحنة",
  61:"الصف",62:"الجمعة",63:"المنافقون",64:"التغابن",65:"الطلاق",
  66:"التحريم",67:"الملك",68:"القلم",69:"الحاقة",70:"المعارج",
  71:"نوح",72:"الجن",73:"المزمل",74:"المدثر",75:"القيامة",
  76:"الإنسان",77:"المرسلات",78:"النبأ",79:"النازعات",80:"عبس",
  81:"التكوير",82:"الانفطار",83:"المطففين",84:"الانشقاق",85:"البروج",
  86:"الطارق",87:"الأعلى",88:"الغاشية",89:"الفجر",90:"البلد",
  91:"الشمس",92:"الليل",93:"الضحى",94:"الشرح",95:"التين",
  96:"العلق",97:"القدر",98:"البينة",99:"الزلزلة",100:"العاديات",
  101:"القارعة",102:"التكاثر",103:"العصر",104:"الهمزة",105:"الفيل",
  106:"قريش",107:"الماعون",108:"الكوثر",109:"الكافرون",110:"النصر",
  111:"المسد",112:"الإخلاص",113:"الفلق",114:"الناس",
};

interface TafseerVerse {
  id: string;
  source: string;
  category: "tafseer";
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  text: string;
  metadata: {
    dataType: "tafseer";
    edition: string;
    editionName: string;
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
  };
}

async function fetchEdition(edition: typeof EDITIONS[number]): Promise<TafseerVerse[]> {
  console.log(`\n📥 Fetching ${edition.name} (${edition.id})...`);

  const url = `${BASE_URL}/${edition.id}`;
  let retries = 0;

  while (retries < 5) {
    try {
      const res = await fetch(url, {
        headers: { "Accept": "application/json" },
        signal: AbortSignal.timeout(60_000),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const data = await res.json() as {
        code: number;
        data: {
          surahs: Array<{
            number: number;
            ayahs: Array<{ numberInSurah: number; text: string }>;
          }>;
        };
      };

      if (data.code !== 200) throw new Error(`API code ${data.code}`);

      const verses: TafseerVerse[] = [];

      for (const surah of data.data.surahs) {
        const surahName = SURAH_NAMES[surah.number] ?? `سورة ${surah.number}`;
        for (const ayah of surah.ayahs) {
          // Skip empty tafseer texts
          if (!ayah.text?.trim()) continue;

          verses.push({
            id: `tafseer_${edition.id}_${surah.number}_${ayah.numberInSurah}`,
            source: edition.name,
            category: "tafseer",
            surahNumber: surah.number,
            surahName,
            ayahNumber: ayah.numberInSurah,
            text: ayah.text.trim(),
            metadata: {
              dataType: "tafseer",
              edition: edition.id,
              editionName: edition.name,
              surahNumber: surah.number,
              surahName,
              ayahNumber: ayah.numberInSurah,
            },
          });
        }
      }

      console.log(`   ✅ ${verses.length.toLocaleString()} آيات بتفسير`);
      return verses;
    } catch (err) {
      retries++;
      console.warn(`   ⚠️  محاولة ${retries}/5 فشلت: ${String(err)}`);
      if (retries < 5) await sleep(5_000 * retries);
    }
  }

  throw new Error(`فشل تنزيل ${edition.name} بعد 5 محاولات`);
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log("=".repeat(60));
  console.log("📖 تنزيل التفاسير الأربعة من alquran.cloud");
  console.log("=".repeat(60));

  let totalVerses = 0;

  for (let i = 0; i < EDITIONS.length; i++) {
    const edition = EDITIONS[i];
    const outFile = path.join(OUT_DIR, edition.file);

    // Skip if already downloaded
    if (fs.existsSync(outFile)) {
      const existing = JSON.parse(fs.readFileSync(outFile, "utf8")) as TafseerVerse[];
      console.log(`\n⏭️  ${edition.name} موجود بالفعل (${existing.length.toLocaleString()} آية)`);
      totalVerses += existing.length;
      continue;
    }

    const verses = await fetchEdition(edition);
    fs.writeFileSync(outFile, JSON.stringify(verses, null, 2), "utf8");
    console.log(`   💾 حُفظ في: ${edition.file}`);
    totalVerses += verses.length;

    // Delay between editions to be polite to the API
    if (i < EDITIONS.length - 1) {
      console.log("   ⏳ انتظار 3 ثواني...");
      await sleep(3_000);
    }
  }

  console.log("\n" + "=".repeat(60));
  console.log(`✅ اكتمل التنزيل!`);
  console.log(`📊 إجمالي الآيات بالتفسير: ${totalVerses.toLocaleString()}`);
  console.log("=".repeat(60));
}

main().catch((err) => {
  console.error("❌ خطأ:", err);
  process.exit(1);
});
