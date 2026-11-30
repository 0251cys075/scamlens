export default function TestResultsPage() {
  return (
    <body className="bg-surface font-body-md text-body-md text-on-surface min-h-screen flex flex-col">
<header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
<div className="h-16 max-w-[1200px] mx-auto px-margin-sm md:px-margin flex items-center justify-between">
<div className="flex items-center gap-space-lg">
<a className="flex items-center gap-space-sm" data-path="home" href="#">
<div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shrink-0">
<svg fill="none" height="20" viewBox="0 0 24 24" width="20" xmlns="http://www.w3.org/2000/svg">
<circle cx="10.5" cy="10.5" r="6" stroke="#ffffff" strokeWidth="2.2"></circle>
<path d="M15 15L20 20" stroke="#ffffff" strokeLinecap="round" strokeWidth="2.2"></path>
<path d="M10.5 4.5V1.5L14.5 3L10.5 4.5Z" fill="#c20038"></path>
</svg>
</div>
<span className="font-headline-sm text-headline-sm font-bold text-on-surface tracking-tight">ScamLens</span>
</a>
<a className="inline-flex items-center gap-space-xs px-space-sm py-space-xs rounded-lg font-label-md text-label-md text-on-surface-variant hover:bg-primary-fixed hover:text-on-primary-fixed transition-colors" data-path="home" href="#">
← Analyze another
</a>
</div>
<div className="flex items-center">
<div className="relative">
<select aria-label="Region" className="appearance-none bg-surface-container-lowest text-on-surface font-label-md text-label-md pl-space-sm pr-space-xl py-space-xs rounded-lg shadow-[0_1px_3px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-primary-container cursor-pointer">
<option selected value="Global">Global</option>
<option value="India">India</option>
<option value="US">US</option>
<option value="UK">UK</option>
</select>
<span className="material-symbols-outlined text-[18px] text-on-surface-variant pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">expand_more</span>
</div>
</div>
</div>
</header>
<main className="w-full pt-16 flex-1 bg-surface">
<div className="flex flex-col w-full">
</div>
</main>
</body>
  );
}