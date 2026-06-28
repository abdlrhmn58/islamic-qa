import { setRequestLocale } from "next-intl/server";
import Nav from "@/components/layout/Nav";
import Footer from "@/components/layout/Footer";
import { BookOpen, GitBranch, CheckCircle, MessageCircle } from "lucide-react";
import Link from "next/link";

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const isAr = locale === "ar";

  return (
    <div className="flex flex-col min-h-dvh">
      <Nav />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-16">
        <div className="text-center mb-12">
          <span className="text-gold text-3xl block mb-4">✦</span>
          <h1 className={`text-3xl font-bold text-ink mb-4 ${isAr ? "font-arabic" : ""}`}>
            {isAr ? "عن المنصة" : "About"}
          </h1>
          <p className={`text-ink-muted leading-relaxed max-w-xl mx-auto ${isAr ? "font-arabic" : ""}`}>
            {isAr
              ? "منصة للإجابة على الأسئلة الإسلامية مدعومة بالذكاء الاصطناعي، تستند إلى القرآن الكريم والسنة النبوية وأقوال العلماء المعتمدين."
              : "An AI-powered platform for Islamic Q&A, grounded in the Quran, Sunnah, and established scholarly opinion."}
          </p>
        </div>

        <div className="gold-line mb-12" />

        <div className="flex flex-col gap-6">
          {[
            {
              icon: <BookOpen size={20} />,
              title: isAr ? "مصادر موثقة" : "Verified Sources",
              desc: isAr
                ? "كل إجابة مرتبطة بمصدرها من القرآن والحديث والفقه الإسلامي مع درجة الصحة."
                : "Every answer is linked to its source in Quran, Hadith, or Islamic jurisprudence with authenticity grading.",
            },
            {
              icon: <GitBranch size={20} />,
              title: isAr ? "مقارنة المذاهب الأربعة" : "Four Madhab Comparison",
              desc: isAr
                ? "استعرض آراء المذاهب الحنفي والمالكي والشافعي والحنبلي في المسائل الخلافية."
                : "Browse opinions from Hanafi, Maliki, Shafi'i, and Hanbali schools on contested issues.",
            },
            {
              icon: <CheckCircle size={20} />,
              title: isAr ? "تحقق الأحاديث" : "Hadith Verification",
              desc: isAr
                ? "تقييم درجة صحة الأحاديث المستشهد بها: صحيح، حسن، ضعيف."
                : "Authenticity grading for every hadith cited: Sahih, Hasan, Da'if.",
            },
          ].map(({ icon, title, desc }) => (
            <div
              key={title}
              className="flex gap-4 p-5 rounded-2xl bg-surface border border-frame"
            >
              <div className="w-10 h-10 rounded-xl bg-green-deep flex items-center justify-center text-green shrink-0 mt-0.5">
                {icon}
              </div>
              <div>
                <h3 className={`text-sm font-semibold text-ink mb-1 ${isAr ? "font-arabic" : ""}`}>{title}</h3>
                <p className={`text-xs text-ink-muted leading-relaxed ${isAr ? "font-arabic" : ""}`}>{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="gold-line my-12" />

        {/* Sources */}
        <div className="mb-12">
          <h2 className={`text-xl font-bold text-ink mb-8 ${isAr ? "font-arabic text-right" : ""}`}>
            {isAr ? "المصادر المعتمدة" : "Trusted Sources"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              {
                cat: isAr ? "القرآن الكريم" : "Holy Quran",
                items: isAr ? ["القرآن الكريم"] : ["The Holy Quran"],
              },
              {
                cat: isAr ? "كتب الحديث" : "Hadith Collections",
                items: isAr
                  ? ["صحيح البخاري","صحيح مسلم","جامع الترمذي","سنن أبي داود","سنن النسائي","سنن ابن ماجه","مسند أحمد","موطأ مالك","سنن الدارمي"]
                  : ["Sahih Bukhari","Sahih Muslim","Jami' al-Tirmidhi","Sunan Abu Dawud","Sunan al-Nasai","Sunan Ibn Majah","Musnad Ahmad","Muwatta Malik","Sunan al-Darimi"],
              },
              {
                cat: isAr ? "كتب التفسير" : "Tafsir",
                items: isAr
                  ? ["تفسير ابن كثير","تفسير الطبري","تفسير السعدي","تفسير القرطبي"]
                  : ["Tafsir Ibn Kathir","Tafsir al-Tabari","Tafsir al-Saadi","Tafsir al-Qurtubi"],
              },
              {
                cat: isAr ? "فتاوى وسيرة" : "Fatwas & Seerah",
                items: isAr
                  ? ["فتاوى ابن باز","فتاوى ابن عثيمين","السيرة النبوية"]
                  : ["Fatwas of Ibn Baz","Fatwas of Ibn Uthaymin","Prophet's Biography"],
              },
            ].map(({ cat, items }) => (
              <div key={cat} className="p-5 rounded-2xl bg-surface border border-frame flex flex-col gap-3">
                <h3 className={`text-[11px] font-semibold text-gold uppercase tracking-wider pb-2 border-b border-gold/20 ${isAr ? "font-arabic text-right" : ""}`}>
                  {cat}
                </h3>
                <div className={`flex flex-col gap-1.5 ${isAr ? "items-end" : ""}`}>
                  {items.map((s) => (
                    <span key={s} className={`text-sm text-ink-muted ${isAr ? "font-arabic" : ""}`}>{s}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 text-center">
          <Link
            href={`/${locale}/chat`}
            className="inline-flex items-center gap-2 bg-green hover:bg-green-bright text-[#0A0E0C] font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            <MessageCircle size={18} />
            {isAr ? "ابدأ الاستفسار" : "Start Asking"}
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
