<script setup lang="ts">
import type { AdminOrder, Invoice } from '@cabinet/api-client';
import { UiBadge, UiButton, UiCard, UiIcon, countOf, formatDate, formatMoney } from '@cabinet/ui';
import { computed } from 'vue';
import { api } from '../api';
import { INVOICE_STATUS, PAYMENT_STATUS } from '../labels';

const props = defineProps<{ order: AdminOrder; busy: boolean }>();

const emit = defineEmits<{ pay: [invoice: Invoice] }>();

/** Сначала действующие счета, аннулированные — в конце. */
const invoices = computed(() =>
  [...props.order.invoices].sort(
    (a, b) => Number(a.status === 'void') - Number(b.status === 'void') || b.id - a.id,
  ),
);

const pdfUrl = (invoice: Invoice): string => api.invoicePdfUrl(props.order.number, invoice.id);
</script>

<template>
  <UiCard title="Счета и оплата">
    <template #actions>
      <UiBadge :tone="PAYMENT_STATUS[order.paymentStatus].tone" size="sm" dot>
        {{ PAYMENT_STATUS[order.paymentStatus].label }}
      </UiBadge>
    </template>

    <p v-if="!invoices.length" class="text-sm leading-relaxed text-slate-600">
      Счёт выставится автоматически при отправке предложения — на все подобранные позиции.
    </p>

    <ul v-else class="flex flex-col gap-3">
      <li
        v-for="invoice in invoices"
        :key="invoice.id"
        class="rounded-xl border p-3"
        :class="invoice.status === 'void' ? 'border-slate-200 bg-slate-50 text-slate-500' : 'border-slate-200'"
      >
        <div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p class="text-sm font-semibold" :class="invoice.status === 'void' ? 'text-slate-500 line-through' : 'text-slate-900'">
            Счёт {{ invoice.number }}
          </p>
          <UiBadge :tone="INVOICE_STATUS[invoice.status].tone" size="sm">
            {{ INVOICE_STATUS[invoice.status].label }}
          </UiBadge>
        </div>
        <p class="mt-1 text-sm tabular-nums">
          {{ formatMoney(invoice.totalKopecks) }} ·
          {{ countOf(invoice.itemPositions.length, ['позиция', 'позиции', 'позиций']) }}
        </p>
        <p class="mt-0.5 text-xs text-slate-500">
          Выставлен {{ formatDate(invoice.issuedAt, 'datetime') }}
          <template v-if="invoice.paidAt"> · оплачен {{ formatDate(invoice.paidAt, 'datetime') }}</template>
          <template v-if="invoice.replacesNumber"> · заменил {{ invoice.replacesNumber }}</template>
        </p>

        <div v-if="invoice.status !== 'void'" class="mt-3 flex flex-wrap gap-2">
          <UiButton v-if="invoice.status === 'issued'" size="sm" :disabled="busy" @click="emit('pay', invoice)">
            Отметить оплату
          </UiButton>
          <UiButton variant="secondary" size="sm" :href="pdfUrl(invoice)" download>
            <template #icon><UiIcon name="download" :size="15" /></template>
            PDF
          </UiButton>
        </div>
      </li>
    </ul>

    <p v-if="invoices.length" class="mt-3 text-xs leading-relaxed text-slate-500">
      Неоплаченный счёт всегда соответствует подбору: при изменении позиций он аннулируется и выставляется новый.
      Оплаченные счета не меняются.
    </p>
  </UiCard>
</template>
