import { setRequestLocale } from "next-intl/server";
import Link from "next/link";
import Nav from "@/components/layout/Nav";
import Footer from "@/components/layout/Footer";
import { MessageCircle, BookOpen, GitBranch, CheckCircle } from "lucide-react";

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex flex-col gap-3 p-5 rounded-2xl bg-surface border border-frame hover:border-green-muted transition-colors">
      <div className="w-10 h-10 rounded-xl bg-green-deep flex items-center justify-center text-green shrink-0">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="text-xs text-ink-muted leading-relaxed">{desc}</p>
    </div>
  );
}

export default async function LandingPage({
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

      {/* ── Hero ── */}
      <section className="relative flex flex-col items-center justify-center text-center px-4 pt-24 pb-20 gap-6 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(43,182,115,0.08) 0%, transparent 70%)" }}
        />

        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-gold/30 text-gold text-xs font-medium">
          ✦ {isAr ? "مدعوم بالذكاء الاصطناعي" : "AI-powered"}
        </span>

        <h1 className={`text-4xl md:text-6xl font-bold text-ink leading-tight max-w-3xl ${isAr ? "font-arabic" : ""}`}>
          {isAr ? (
            <>إجابات شرعية <span className="text-green">موثقة</span></>
          ) : (
            <>Documented <span className="text-green">Islamic Answers</span></>
          )}
        </h1>

        <p className={`text-base md:text-lg text-ink-muted max-w-xl leading-relaxed ${isAr ? "font-arabic" : ""}`}>
          {isAr
            ? "اسأل عن أي مسألة إسلامية وتلقَّ إجابة مستندة إلى القرآن والسنة وأقوال العلماء"
            : "Ask any Islamic question and receive answers grounded in Quran, Sunnah, and scholarly opinion"}
        </p>

        <div className="flex flex-wrap justify-center gap-3 mt-2">
          <Link
            href={`/${locale}/chat`}
            className="inline-flex items-center gap-2 bg-green hover:bg-green-bright text-base px-6 py-3 rounded-xl font-semibold text-[#0A0E0C] transition-colors"
          >
            <MessageCircle size={18} />
            {isAr ? "ابدأ الاستفسار" : "Start Asking"}
          </Link>
          <Link
            href={`/${locale}#sources`}
            className="inline-flex items-center gap-2 border border-frame hover:border-green-muted text-ink-muted hover:text-ink px-6 py-3 rounded-xl font-medium transition-colors"
          >
            {isAr ? "تعرف على المصادر" : "View Sources"}
          </Link>
        </div>
      </section>

      <div className="gold-line mx-4 md:mx-16" />

      {/* ── Features ── */}
      <section className="max-w-5xl mx-auto w-full px-4 py-16">
        <h2 className={`text-2xl font-bold text-center text-ink mb-10 ${isAr ? "font-arabic" : ""}`}>
          {isAr ? "لماذا هذا النظام؟" : "Why this system?"}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FeatureCard
            icon={<BookOpen size={20} />}
            title={isAr ? "مصادر موثقة" : "Verified Sources"}
            desc={isAr
              ? "كل إجابة مرتبطة بمصدرها من القرآن والحديث والفقه الإسلامي"
              : "Every answer is linked to its source in Quran, Hadith, or Islamic jurisprudence"}
          />
          <FeatureCard
            icon={<GitBranch size={20} />}
            title={isAr ? "مقارنة المذاهب" : "Madhab Comparison"}
            desc={isAr
              ? "استعرض آراء المذاهب الأربعة في المسائل الخلافية"
              : "Browse opinions from all four major schools of thought"}
          />
          <FeatureCard
            icon={<CheckCircle size={20} />}
            title={isAr ? "تحقق الأحاديث" : "Hadith Verification"}
            desc={isAr
              ? "تقييم درجة صحة الأحاديث المستشهد بها"
              : "Authenticity grading for every hadith cited"}
          />
        </div>
      </section>

      {/* ── Sources ── */}
      <section id="sources" className="bg-surface border-y border-frame py-16 px-4">
        <div className="max-w-5xl mx-auto">
          <h2 className={`text-2xl font-bold text-center text-ink mb-10 ${isAr ? "font-arabic" : ""}`}>
            {isAr ? "المصادر المعتمدة" : "Trusted Sources"}
          </h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {/* القرآن الكريم */}
            <div className="flex flex-col gap-3">
              <h3 className={`text-[11px] font-semibold text-gold uppercase tracking-wider pb-2 border-b border-gold/20 ${isAr ? "font-arabic text-right" : ""}`}>
                {isAr ? "القرآن الكريم" : "Holy Quran"}
              </h3>
              <span className={`text-sm text-ink-muted leading-relaxed ${isAr ? "font-arabic text-right" : ""}`}>
                {isAr ? "القرآن الكريم" : "The Holy Quran"}
              </span>
            </div>

            {/* كتب الحديث */}
            <div className="flex flex-col gap-3">
              <h3 className={`text-[11px] font-semibold text-gold uppercase tracking-wider pb-2 border-b border-gold/20 ${isAr ? "font-arabic text-right" : ""}`}>
                {isAr ? "كتب الحديث" : "Hadith"}
              </h3>
              <div className={`flex flex-col gap-1.5 ${isAr ? "items-end" : ""}`}>
                {(isAr
                  ? ["صحيح البخاري","صحيح مسلم","جامع الترمذي","سنن أبي داود","سنن النسائي","سنن ابن ماجه","مسند أحمد","موطأ مالك","سنن الدارمي"]
                  : ["Sahih Bukhari","Sahih Muslim","Jami' al-Tirmidhi","Sunan Abu Dawud","Sunan al-Nasai","Sunan Ibn Majah","Musnad Ahmad","Muwatta Malik","Sunan al-Darimi"]
                ).map((s) => (
                  <span key={s} className={`text-sm text-ink-muted ${isAr ? "font-arabic" : ""}`}>{s}</span>
                ))}
              </div>
            </div>

            {/* التفسير */}
            <div className="flex flex-col gap-3">
              <h3 className={`text-[11px] font-semibold text-gold uppercase tracking-wider pb-2 border-b border-gold/20 ${isAr ? "font-arabic text-right" : ""}`}>
                {isAr ? "التفسير" : "Tafsir"}
              </h3>
              <div className={`flex flex-col gap-1.5 ${isAr ? "items-end" : ""}`}>
                {(isAr
                  ? ["تفسير ابن كثير","تفسير الطبري","تفسير السعدي","تفسير القرطبي"]
                  : ["Tafsir Ibn Kathir","Tafsir al-Tabari","Tafsir al-Saadi","Tafsir al-Qurtubi"]
                ).map((s) => (
                  <span key={s} className={`text-sm text-ink-muted ${isAr ? "font-arabic" : ""}`}>{s}</span>
                ))}
              </div>
            </div>

            {/* فتاوى وسيرة */}
            <div className="flex flex-col gap-3">
              <h3 className={`text-[11px] font-semibold text-gold uppercase tracking-wider pb-2 border-b border-gold/20 ${isAr ? "font-arabic text-right" : ""}`}>
                {isAr ? "فتاوى وسيرة" : "Fatwas & Seerah"}
              </h3>
              <div className={`flex flex-col gap-1.5 ${isAr ? "items-end" : ""}`}>
                {(isAr
                  ? ["فتاوى ابن باز","فتاوى ابن عثيمين","السيرة النبوية"]
                  : ["Fatwas of Ibn Baz","Fatwas of Ibn Uthaymin","Prophet's Biography"]
                ).map((s) => (
                  <span key={s} className={`text-sm text-ink-muted ${isAr ? "font-arabic" : ""}`}>{s}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
