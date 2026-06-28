export default function Header() {
  return (
    <header className="bg-islamic-green text-white px-6 py-4 shadow-lg">
      <div className="max-w-4xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">☪️</span>
          <div>
            <h1 className="text-xl font-bold">المساعد الإسلامي</h1>
            <p className="text-xs text-green-200 opacity-80">
              إجابات موثقة من المصادر الشرعية
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-4 text-sm">
          <a href="#" className="text-green-200 hover:text-white transition-colors">
            عن النظام
          </a>
          <a href="#" className="text-green-200 hover:text-white transition-colors">
            المصادر
          </a>
        </nav>
      </div>
    </header>
  );
}
