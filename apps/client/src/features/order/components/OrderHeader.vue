<script setup lang="ts">
import type { Order } from '@cabinet/api-client';
import { countOf, formatDate, UiBadge } from '@cabinet/ui';
import type { OrderView } from '../order-view';
import { POSITIONS } from '../status-copy';

defineProps<{ order: Order; view: OrderView }>();
</script>

<template>
  <header class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
    <div class="min-w-0">
      <p class="text-sm text-slate-500">{{ order.payer.name }}</p>
      <h1 class="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
        Заявка №&nbsp;{{ order.number }}
      </h1>
      <p class="mt-1.5 text-sm text-slate-600">
        Получена {{ formatDate(order.receivedAt, 'full') }} · {{ countOf(order.totals.totalCount, POSITIONS) }}
      </p>
    </div>

    <!-- Две оси рядом, но раздельно: работа над заявкой и деньги. -->
    <dl class="flex flex-wrap gap-x-6 gap-y-3">
      <div>
        <dt class="text-xs font-medium tracking-wide text-slate-500 uppercase">Обработка заявки</dt>
        <dd class="mt-1.5">
          <UiBadge :tone="view.process.tone" dot>{{ view.process.label }}</UiBadge>
        </dd>
      </div>
      <div>
        <dt class="text-xs font-medium tracking-wide text-slate-500 uppercase">Оплата</dt>
        <dd class="mt-1.5">
          <UiBadge :tone="view.payment.tone" dot>{{ view.payment.label }}</UiBadge>
        </dd>
      </div>
    </dl>
  </header>
</template>
