@props(['disabled' => false])

<input @disabled($disabled) {{ $attributes->merge(['class' => 'rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] px-4 py-3 text-[15px] font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 transition focus:border-brand-600 focus:bg-white dark:focus:bg-[#15161b] focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:opacity-60']) }}>
