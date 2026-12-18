@if (empty($callers))
    <p class="mt-4 text-sm text-slate-500 dark:text-slate-400">Belum ada telepon yang selesai hari ini.</p>
@else
    <ol class="mt-3 divide-y divide-black/5 dark:divide-white/10">
        @foreach ($callers as $caller)
            <li class="flex items-center gap-4 py-2.5">
                <div class="min-w-0 flex-1">
                    <p class="truncate font-semibold">{{ $caller['name'] }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">nelpon {{ $caller['callee'] }} · {{ $caller['time'] }}</p>
                </div>
                <span class="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">{{ $caller['minutes'] }} mnt</span>
            </li>
        @endforeach
    </ol>
@endif
