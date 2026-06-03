export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-800/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 sm:gap-12">
          <div className="col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-6 h-6 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center">
                <span className="text-zinc-300 font-semibold text-[10px] tracking-tight">AP</span>
              </div>
              <span className="font-semibold text-white text-sm tracking-tight">AuditPro</span>
            </div>
            <p className="text-sm text-zinc-500 leading-relaxed">
              Technical website diagnostics.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-medium text-zinc-400 uppercase tracking-wider mb-3">
              Product
            </h4>
            <ul className="space-y-2">
              <li><a href="#features" className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors">Features</a></li>
              <li><a href="#how-it-works" className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors">How It Works</a></li>
              <li><a href="#faq" className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors">FAQ</a></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-zinc-800/50 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-xs text-zinc-600">
            &copy; {new Date().getFullYear()} AuditPro. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
