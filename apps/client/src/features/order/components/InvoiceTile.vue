<script setup lang="ts">
import { formatDate, formatMoney, UiBadge, UiButton, UiIcon } from '@cabinet/ui';
import type { InvoiceView } from '../order-view';

/** Счёт как документ: что в нём, сколько, оплачен ли — и кнопка скачивания. */
defineProps<{
  entry: InvoiceView;
  /** Ссылка на PDF этого счёта. */
  url: string;
}>();
</script>

<template>
  <li class="rounded-xl bg-white p-3 ring-1 ring-slate-900/10 sm:px-4">
    <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
      <div class="flex min-w-0 items-start gap-3">
        <span
          class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"
          aria-hidden="true"
        >
          <UiIcon name="file" :size="18" />
        </span>
        <div class="min-w-0">
          <p class="text-sm font-medium break-words text-slate-900">
            Счёт {{ entry.invoice.number }}
            <span class="font-normal whitespace-nowrap text-slate-500">
              от {{ formatDate(entry.invoice.issuedAt, 'full') }}
            </span>
          </p>
          <p class="mt-0.5 text-[13px] text-slate-600">В счёте {{ entry.coverage }}</p>
        </div>
      </div>

      <div class="flex shrink-0 flex-col gap-3 md:flex-row md:items-center md:gap-5">
        <div class="flex items-center justify-between gap-3 md:flex-col md:items-end md:gap-1.5">
          <p class="text-lg leading-none font-semibold tracking-tight text-slate-900 tabular-nums">
            {{ formatMoney(entry.invoice.totalKopecks) }}
          </p>
          <UiBadge v-if="entry.showStatus" :tone="entry.status.tone" size="sm">{{ entry.status.label }}</UiBadge>
        </div>

        <UiButton
          class="w-full md:w-auto"
          :variant="entry.invoice.status === 'paid' ? 'secondary' : 'primary'"
          :href="url"
          download
        >
          <template #icon><UiIcon name="download" :size="18" /></template>
          Скачать счёт (PDF)
        </UiButton>
      </div>
    </div>

    <ul v-if="entry.notes.length" class="mt-3 flex flex-col gap-1.5 border-t border-slate-100 pt-3">
      <li v-for="note in entry.notes" :key="note" class="flex gap-2 text-[13px] leading-relaxed text-slate-600">
        <UiIcon name="info" :size="15" class="mt-0.5 text-slate-400" />
        <span>{{ note }}</span>
      </li>
    </ul>
  </li>
</template>
