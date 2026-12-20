<script setup lang="ts">
import type { Order } from '@cabinet/api-client';
import { formatMoney, UiBadge, UiCallout, UiCard } from '@cabinet/ui';
import type { OrderView } from '../order-view';
import ItemRow from './ItemRow.vue';
import { ITEMS_GRID } from './items-grid';

defineProps<{ order: Order; view: OrderView }>();
</script>

<template>
  <UiCard title="Позиции заявки" :subtitle="view.items.subtitle" flush>
    <div
      class="hidden border-y border-slate-200 bg-slate-50 px-5 py-2 text-[11px] font-medium tracking-wide text-slate-500 uppercase"
      :class="ITEMS_GRID"
      aria-hidden="true"
    >
      <span>№</span>
      <span>Ваша позиция и наше предложение</span>
      <span class="text-right">Кол-во</span>
      <span class="text-right">Цена</span>
      <span class="text-right">Сумма</span>
    </div>

    <ol class="divide-y divide-slate-200 border-t border-slate-200 sm:border-t-0">
      <ItemRow v-for="item in order.items" :key="item.id" :item="item" :pending="view.items.pending" />
    </ol>

    <footer class="rounded-b-2xl border-t border-slate-200 bg-slate-50/80 px-4 py-4 sm:px-5 sm:py-5">
      <div class="flex items-end justify-between gap-4">
        <div class="min-w-0">
          <p class="text-[15px] font-semibold text-slate-900">{{ view.totals.label }}</p>
          <p v-if="view.totals.scope" class="mt-0.5 text-[13px] text-slate-500">{{ view.totals.scope }}</p>
        </div>

        <div class="shrink-0 text-right">
          <UiBadge v-if="view.totals.preliminary && view.totals.amountKopecks !== null" tone="info" size="sm">
            Предварительно
          </UiBadge>
          <p
            v-if="view.totals.amountKopecks !== null"
            class="mt-1 text-2xl leading-none font-semibold tracking-tight text-slate-900 tabular-nums sm:text-[28px]"
          >
            {{ formatMoney(view.totals.amountKopecks) }}
          </p>
          <p v-else class="text-sm text-slate-500">Появится после подбора</p>
        </div>
      </div>

      <UiCallout v-if="view.totals.note" class="mt-4" compact :tone="view.totals.preliminary ? 'info' : 'neutral'">
        {{ view.totals.note }}
      </UiCallout>
    </footer>
  </UiCard>
</template>
