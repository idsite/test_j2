<script setup lang="ts">
import type { Order } from '@cabinet/api-client';
import { formatDate, formatMoney, UiBadge, UiButton, UiCard, UiIcon } from '@cabinet/ui';
import { computed } from 'vue';
import type { OrderView } from '../order-view';

const props = defineProps<{
  order: Order;
  view: OrderView;
  /** Строит ссылку на PDF по идентификатору счёта. */
  invoiceUrl: (invoiceId: number) => string;
}>();

/** Сводка «оплачено / к оплате» нужна, только когда счетов несколько. */
const showSummary = computed(() => props.view.invoices.length > 1);
const trainingNote = computed(() => props.order.invoices.find((invoice) => invoice.isTraining)?.note ?? null);
</script>

<template>
  <UiCard title="Оплата и счёт">
    <template #actions>
      <UiBadge :tone="view.payment.tone" size="sm" dot>{{ view.payment.label }}</UiBadge>
    </template>

    <p v-if="view.paymentHint" class="text-sm leading-relaxed text-slate-600">{{ view.paymentHint }}</p>

    <ul v-else class="flex flex-col gap-5">
      <li
        v-for="entry in view.invoices"
        :key="entry.invoice.id"
        class="border-t border-slate-100 pt-5 first:border-t-0 first:pt-0"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-sm font-medium break-words text-slate-900">Счёт {{ entry.invoice.number }}</p>
            <p class="mt-0.5 text-[13px] text-slate-500">от {{ formatDate(entry.invoice.issuedAt, 'full') }}</p>
          </div>
          <UiBadge v-if="showSummary" :tone="entry.status.tone" size="sm" class="shrink-0">
            {{ entry.status.label }}
          </UiBadge>
        </div>

        <p class="mt-3 text-[28px] leading-none font-semibold tracking-tight text-slate-900 tabular-nums">
          {{ formatMoney(entry.invoice.totalKopecks) }}
        </p>
        <p class="mt-1.5 text-[13px] text-slate-600">В счёте {{ entry.coverage }}</p>

        <UiButton
          class="mt-4"
          block
          :variant="entry.invoice.status === 'paid' ? 'secondary' : 'primary'"
          :href="invoiceUrl(entry.invoice.id)"
          download
        >
          <template #icon><UiIcon name="download" :size="18" /></template>
          Скачать счёт (PDF)
        </UiButton>

        <ul v-if="entry.notes.length" class="mt-3 flex flex-col gap-1.5">
          <li v-for="note in entry.notes" :key="note" class="flex gap-2 text-[13px] leading-relaxed text-slate-600">
            <UiIcon name="info" :size="15" class="mt-0.5 text-slate-400" />
            <span>{{ note }}</span>
          </li>
        </ul>
      </li>
    </ul>

    <dl v-if="showSummary" class="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
      <div>
        <dt class="text-slate-500">Оплачено</dt>
        <dd class="mt-0.5 font-semibold text-slate-900 tabular-nums">{{ formatMoney(order.totals.paidTotalKopecks) }}</dd>
      </div>
      <div>
        <dt class="text-slate-500">К оплате</dt>
        <dd class="mt-0.5 font-semibold text-slate-900 tabular-nums">{{ formatMoney(order.totals.dueTotalKopecks) }}</dd>
      </div>
    </dl>

    <p v-if="trainingNote && view.invoices.length" class="mt-4 text-xs leading-relaxed text-slate-500">
      {{ trainingNote }}
    </p>
  </UiCard>
</template>
