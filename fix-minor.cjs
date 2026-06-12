const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/bg-slate-50\/50/g, 'bg-[#050505]');
code = code.replace(/bg-slate-100\/50/g, 'bg-[#111]');
code = code.replace(/bg-slate-250 bg-zinc-700/g, 'bg-zinc-800');
code = code.replace(/hover:bg-slate-250 hover:bg-zinc-800/g, 'hover:bg-zinc-800');
code = code.replace(/bg-emerald-100 text-emerald-800/g, 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20');

fs.writeFileSync('src/App.tsx', code);
