<template>
  <div class="flex min-h-dvh flex-col">
    <header class="bg-slate-900 text-white">
      <div class="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
        <RouterLink to="/orders" class="flex items-center gap-2 text-sm font-semibold">
          <span class="flex size-7 items-center justify-center rounded-lg bg-white/10" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M2 4h12M2 8h12M2 12h7" />
            </svg>
          </span>
          Админка · Заявки
        </RouterLink>
        <p class="text-xs text-slate-400">Прототип: вход без авторизации</p>
      </div>
    </header>

    <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
      <RouterView />
    </main>
  </div>
</template>
