const fs = require('fs');

let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Overall Layout & Canvas
code = code.replace(
  /className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased flex flex-col"/g,
  'className="min-h-screen bg-[#050505] text-zinc-100 font-sans antialiased flex flex-col overflow-hidden"'
);

// 2. Header tweaks to match the dark bento aesthetic
code = code.replace(
  /className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-xs px-6 py-4 flex items-center justify-between"/g,
  'className="bg-[#050505] sticky top-0 z-50 px-6 pt-6 pb-4 flex items-end justify-between"'
);

code = code.replace(
  /className="text-xl font-bold font-display tracking-tight text-slate-900">NEO ADSYS<\/h1>/g,
  'className="text-4xl font-black tracking-tighter text-white">NEO ADSYS<span className="text-blue-500">.</span>AI</h1>'
);

code = code.replace(
  /<p className="text-xs text-slate-500 font-mono">Academic Synthesis & Homework Suite<\/p>/g,
  '<p className="text-[10px] text-zinc-500 font-medium uppercase tracking-[0.2em] mt-1">Infrastructure & Development Roadmap v1.0</p>'
);

// Header icons & wrappers
code = code.replace(
  /className="bg-indigo-600 text-white p-2 rounded-xl flex items-center justify-center shadow-md"/g,
  'className="hidden"' // Hide the book icon
);

code = code.replace(
  /bg-slate-100 px-3 py-1.5/g,
  'bg-transparent px-3 py-1.5'
);

code = code.replace(
  /bg-slate-100 p-1.5 pr-3/g,
  'bg-transparent p-1.5 pr-3'
);

code = code.replace(
  /border border-slate-200/g,
  'border border-zinc-800'
);

code = code.replace(
  /text-slate-600/g,
  'text-zinc-500'
);

// 3. Timeline bar 
code = code.replace(
  /<section className="bg-indigo-900 text-indigo-100 py-3 px-6 text-xs flex flex-wrap justify-between items-center gap-2">/g,
  '<section className="bg-[#050505] text-[10px] text-zinc-500 uppercase font-bold tracking-widest py-3 px-6 flex flex-wrap justify-between items-center gap-6">'
);
code = code.replace(
  /<span className="font-medium">16 WEEK INTEGRATION<\/span>/g,
  '<span className="text-xl font-mono text-blue-400">16 WEEKS</span>'
);
code = code.replace(
  /<div className="w-48 bg-indigo-950 rounded-full h-2 overflow-hidden mx-2">/g,
  '<div className="w-48 bg-zinc-800 rounded-full h-1.5 overflow-hidden mx-2">'
);
code = code.replace(
  /bg-amber-400 h-full/g,
  'bg-blue-500 h-full'
);

// Massive mapping dict for Tailwind classes (safely mapped)
const classMaps = [
  // Container & Core structures
  ['bg-slate-50 ', 'bg-[#050505] '],
  ['bg-slate-50\n', 'bg-[#050505]\n'],
  ['bg-slate-50"', 'bg-[#050505]"'],
  ['bg-white ', 'bg-[#111] '],
  ['bg-white\n', 'bg-[#111]\n'],
  ['bg-white"', 'bg-[#111]"'],
  ['bg-slate-100 ', 'bg-[#111] '],
  ['bg-slate-100\n', 'bg-[#111]\n'],
  ['bg-slate-200 ', 'bg-zinc-800 '],
  ['bg-slate-300 ', 'bg-zinc-700 '],
  ['bg-slate-900 ', 'bg-white '], // Inverse logic for dark mode
  
  // Custom borders
  ['border-slate-100', 'border-zinc-800'],
  ['border-slate-200', 'border-zinc-800'],
  ['border-slate-300', 'border-zinc-700'],
  ['border-slate-400', 'border-zinc-600'],
  
  // Custom text colors
  ['text-slate-900', 'text-white'],
  ['text-slate-800', 'text-zinc-200'],
  ['text-slate-700', 'text-zinc-300'],
  ['text-slate-600', 'text-zinc-400'],
  ['text-slate-500', 'text-zinc-500'],
  ['text-slate-400', 'text-zinc-500'],
  
  // Hover states
  ['hover:bg-slate-50', 'hover:bg-[#111]'],
  ['hover:bg-slate-100', 'hover:bg-[#111] border-zinc-700'],
  ['hover:text-slate-900', 'hover:text-white'],
  
  // Brand colors (Indigo -> Blue)
  ['bg-indigo-50', 'bg-blue-500/10'],
  ['bg-indigo-100', 'bg-blue-500/20'],
  ['bg-indigo-500', 'bg-blue-500'],
  ['bg-indigo-600', 'bg-blue-600'],
  ['bg-indigo-700', 'bg-blue-500'],
  ['bg-indigo-800', 'bg-blue-700'],
  ['text-indigo-600', 'text-blue-500'],
  ['text-indigo-700', 'text-blue-400'],
  ['text-indigo-800', 'text-blue-300'],
  ['border-indigo-100', 'border-blue-500/20'],
  ['border-indigo-200', 'border-blue-500/30'],
  ['border-indigo-400', 'border-blue-500/50'],
  ['border-indigo-500', 'border-blue-500'],
  ['hover:bg-indigo-50', 'hover:bg-blue-500/10'], 
  ['hover:border-indigo-400', 'hover:border-blue-500/50'],
  ['focus:border-indigo-500', 'focus:border-blue-500'],
  ['focus:ring-indigo-500/20', 'focus:ring-blue-500/20'],
  
  // Emerald replacements match the bento design
  ['bg-emerald-50', 'bg-emerald-500/5'],
  ['text-emerald-700', 'text-emerald-400'],
  ['border-emerald-200', 'border-emerald-500/20'],
  ['text-emerald-600', 'text-emerald-500'],
  
  // Amber / Violet equivalents
  ['bg-amber-100', 'bg-amber-500/10'],
  ['text-amber-800', 'text-amber-400'],
  
  ['bg-violet-50', 'bg-purple-500/10'],
  ['text-violet-600', 'text-purple-400'],
  ['border-violet-200', 'border-purple-500/20'],
  
  // Structural radius and shadow
  ['rounded-2xl', 'rounded-3xl'],
  ['rounded-xl', 'rounded-2xl'],
  ['shadow-sm', ''],
  ['shadow-md shadow-indigo-200', 'shadow-none']
];

for (const [key, value] of classMaps) {
  code = code.split(key).join(value);
}

// Ensure the main container gives a dark background properly
// E.g., `flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col md:flex-row gap-6`
code = code.replace(
  /className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col md:flex-row gap-6"/g,
  'className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col md:flex-row gap-6 h-full overflow-hidden"'
);

// Sidebar background active fix
// old active sidebar logic (might be broken by the mapped replace): `"bg-blue-600 text-white font-medium"`
code = code.replace(
  /\? "bg-blue-600 text-white font-medium shadow-none"/g,
  '? "bg-[#111] border border-blue-500/20 text-blue-400 transition-colors font-medium"'
);

// Panel background fix (main window)
code = code.replace(
  /className="flex-1 bg-\[#111\] border border-zinc-800 rounded-3xl overflow-hidden  h-full flex flex-col relative"/g,
  'className="flex-1 bg-transparent border-none rounded-3xl overflow-hidden h-full flex flex-col relative"'
);

// In order to make it look like the Bento grid, we need the background color to match "#050505" and "#111" for cards.
// E.g. grid items
code = code.replace(
  /className="p-4 rounded-3xl border border-zinc-800 bg-\[#111\] hover:shadow-md transition-shadow"/g,
  'className="col-span-1 row-span-1 bg-[#111] border border-zinc-800 hover:border-blue-500/30 rounded-3xl p-6 transition-colors flex flex-col justify-between"'
);

// Header grid wrapper (Roadmap Tab grid)
code = code.replace(
  /className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 auto-rows-auto"/g,
  'className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 grid-rows-3 gap-4"'
);

// Sub panel padding `p-6 lg:p-8` instead of `p-4 md:p-6` for better bento margins.
code = code.replace(
  /p-4 md:p-6 overflow-y-auto custom-scrollbar/g,
  'p-0 lg:p-0 overflow-y-auto custom-scrollbar space-y-4' // Removing padding so cards look independent 
);

fs.writeFileSync('src/App.tsx', code);
