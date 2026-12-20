<script setup lang="ts">
import { ApiError, type AdminOrderListItem } from '@cabinet/api-client';
import { UiBadge, UiButton, UiCallout, UiCard, UiSkeleton, formatDate, formatMoney } from '@cabinet/ui';
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { api } from '../api';
import { ORDER_STATUS, PAYMENT_STATUS } from '../labels';

const POLL_INTERVAL_MS = 10000;

const orders = shallowRef<AdminOrderListItem[] | null>(null);
const error = ref<string | null>(null);
let timer: ReturnType<typeof setInterval> | undefined;

async function load(): Promise<void> {
  try {
    orders.value = await api.admin.listOrders();
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof ApiError ? cause.message : 'Не удалось загрузить заявки.';
  }
}

const refreshIfVisible = (): void => {
  if (!document.hidden) void load();
};

onMounted(() => {
  void load();
  timer = setInterval(refreshIfVisible, POLL_INTERVAL_MS);
  document.addEventListener('visibilitychange', refreshIfVisible);
});

onBeforeUnmount(() => {
  clearInterval(timer);
  document.removeEventListener('visibilitychange', refreshIfVisible);
});

const progress = (order: AdminOrderListItem): string => `${order.pricedCount} из ${order.totalCount}`;
</script>

<template>
  <div class="flex flex-col gap-5">
    <div>
      <h1 class="text-2xl font-semibold text-slate-900">Заявки</h1>
      <p class="mt-1 text-sm text-slate-600">Входящие заявки покупателей: подбор товаров, счёт, оплата и отгрузка.</p>
    </div>

    <UiCallout v-if="error" tone="danger" title="Не удалось загрузить заявки">
      {{ error }}
      <template #actions>
        <UiButton variant="secondary" size="sm" @click="load">Повторить</UiButton>
      </template>
    </UiCallout>

    <UiCard v-if="orders === null && !error">
      <div class="flex flex-col gap-3" aria-busy="true">
        <UiSkeleton class="h-5 w-1/3" />
        <UiSkeleton class="h-5 w-2/3" />
        <UiSkeleton class="h-5 w-1/2" />
      </div>
    </UiCard>

    <UiCard v-else-if="orders !== null && !orders.length">
      <p class="text-sm text-slate-600">
        Заявок пока нет. Учебная заявка создаётся при первом запуске из папки <code>materials/</code>.
      </p>
    </UiCard>

    <template v-else-if="orders !== null">
      <!-- Компьютер: таблица -->
      <UiCard flush class="hidden overflow-hidden md:block">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-slate-200 bg-slate-50 text-xs font-medium tracking-wide text-slate-500 uppercase">
            <tr>
              <th scope="col" class="px-5 py-3">Заявка</th>
              <th scope="col" class="px-3 py-3">Плательщик</th>
              <th scope="col" class="px-3 py-3">Обработка</th>
              <th scope="col" class="px-3 py-3">Оплата</th>
              <th scope="col" class="px-3 py-3">Подбор</th>
              <th scope="col" class="px-5 py-3 text-right">Сумма</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200">
            <tr v-for="order in orders" :key="order.number" class="hover:bg-slate-50">
              <td class="px-5 py-3.5">
                <RouterLink
                  :to="{ name: 'order', params: { number: order.number } }"
                  class="font-semibold text-brand-700 underline-offset-2 hover:underline"
                >
                  № {{ order.number }}
                </RouterLink>
                <p class="text-xs text-slate-500">от {{ formatDate(order.receivedAt, 'full') }}</p>
              </td>
              <td class="px-3 py-3.5 text-slate-900">{{ order.payerName }}</td>
              <td class="px-3 py-3.5">
                <UiBadge :tone="ORDER_STATUS[order.status].tone" size="sm" dot>
                  {{ ORDER_STATUS[order.status].label }}
                </UiBadge>
              </td>
              <td class="px-3 py-3.5">
                <UiBadge :tone="PAYMENT_STATUS[order.paymentStatus].tone" size="sm" dot>
                  {{ PAYMENT_STATUS[order.paymentStatus].label }}
                </UiBadge>
              </td>
              <td class="px-3 py-3.5 whitespace-nowrap text-slate-700 tabular-nums">
                {{ progress(order) }}
                <span v-if="order.pendingCount" class="text-amber-700">· ждут: {{ order.pendingCount }}</span>
              </td>
              <td class="px-5 py-3.5 text-right font-medium whitespace-nowrap text-slate-900 tabular-nums">
                {{ order.pricedCount ? formatMoney(order.pricedTotalKopecks) : '—' }}
              </td>
            </tr>
          </tbody>
        </table>
      </UiCard>

      <!-- Телефон: карточки -->
      <ul class="flex flex-col gap-3 md:hidden">
        <li v-for="order in orders" :key="order.number">
          <RouterLink
            :to="{ name: 'order', params: { number: order.number } }"
            class="block rounded-2xl border border-slate-200 bg-white p-4 shadow-card"
          >
            <div class="flex items-baseline justify-between gap-3">
              <p class="text-base font-semibold text-brand-700">№ {{ order.number }}</p>
              <p class="font-medium text-slate-900 tabular-nums">
                {{ order.pricedCount ? formatMoney(order.pricedTotalKopecks) : '—' }}
              </p>
            </div>
            <p class="mt-0.5 text-sm text-slate-600">{{ order.payerName }}</p>
            <div class="mt-3 flex flex-wrap gap-1.5">
              <UiBadge :tone="ORDER_STATUS[order.status].tone" size="sm" dot>
                {{ ORDER_STATUS[order.status].label }}
              </UiBadge>
              <UiBadge :tone="PAYMENT_STATUS[order.paymentStatus].tone" size="sm" dot>
                {{ PAYMENT_STATUS[order.paymentStatus].label }}
              </UiBadge>
            </div>
            <p class="mt-2 text-xs text-slate-500">
              Подобрано {{ progress(order) }} · от {{ formatDate(order.receivedAt, 'full') }}
            </p>
          </RouterLink>
        </li>
      </ul>
    </template>
  </div>
</template>
