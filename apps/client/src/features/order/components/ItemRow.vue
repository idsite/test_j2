<script setup lang="ts">
import type { OrderItem } from '@cabinet/api-client';
import { formatMoney, formatQuantity, UiBadge, UiIcon } from '@cabinet/ui';
import type { PendingItemCopy } from '../order-view';
import { ITEM_STATUS } from '../status-copy';
import { ITEMS_GRID } from './items-grid';

defineProps<{
  item: OrderItem;
  /** Формулировки для позиции без предложения: зависят от того, идёт ли подбор. */
  pending: PendingItemCopy;
}>();

const LABEL = 'text-[11px] font-medium tracking-wide text-slate-500 uppercase';
</script>

<template>
  <li class="px-4 py-4 sm:px-5">
    <div class="sm:items-start" :class="ITEMS_GRID">
      <p class="text-sm font-medium text-slate-500 tabular-nums sm:pt-4">
        <span class="sm:hidden">Позиция </span>{{ item.position }}
      </p>

      <!-- Исходная позиция клиента и предложение под ней: стрелка показывает, что одно отвечает другому. -->
      <div class="mt-2 min-w-0 sm:mt-0">
        <p :class="LABEL">Вы запросили</p>
        <p class="mt-0.5 text-[15px] leading-snug font-medium break-words text-slate-900">{{ item.clientName }}</p>

        <div class="mt-2.5 flex gap-2">
          <UiIcon name="corner-down-right" :size="16" class="mt-3 text-slate-400" />

          <div
            v-if="item.status === 'matched'"
            class="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-200/80 ring-inset"
          >
            <p :class="LABEL">Мы предлагаем</p>
            <p class="mt-0.5 text-[15px] leading-snug break-words text-slate-900">{{ item.supplierName }}</p>
            <div class="mt-1.5 flex flex-wrap items-start gap-x-4 gap-y-1 text-[13px]">
              <p v-if="item.supplierSku" class="text-slate-500">Артикул {{ item.supplierSku }}</p>
              <p v-if="item.shippingEta" class="flex items-start gap-1.5 text-slate-700">
                <UiIcon name="truck" :size="15" class="mt-0.5 text-slate-500" />
                <span>Отгрузка: {{ item.shippingEta }}</span>
              </p>
            </div>
          </div>

          <!-- Предложения нет: пунктирная рамка и спокойный тон — это этап работы, а не ошибка. -->
          <div v-else class="min-w-0 flex-1 rounded-xl border border-dashed border-slate-300 px-3 py-2.5">
            <UiBadge :tone="item.status === 'pending' ? pending.tone : ITEM_STATUS[item.status].tone" size="sm">
              <UiIcon :name="item.status === 'pending' ? 'clock' : 'ban'" :size="13" />
              {{ item.status === 'pending' ? pending.label : ITEM_STATUS[item.status].label }}
            </UiBadge>
            <p class="mt-1.5 text-sm leading-relaxed text-slate-600">
              <template v-if="item.status === 'pending'">{{ pending.text }}</template>
              <template v-else>
                {{ item.note ?? 'Этого товара нет у наших поставщиков.' }}
              </template>
            </p>
          </div>
        </div>
      </div>

      <!-- На телефоне — три подписанные колонки, на широком экране ячейки встают в общую сетку строки. -->
      <dl class="mt-3 grid grid-cols-3 gap-x-3 sm:contents">
        <div class="sm:pt-4 sm:text-right">
          <dt :class="[LABEL, 'sm:sr-only']">Кол-во</dt>
          <dd class="mt-0.5 text-sm text-slate-900 tabular-nums sm:mt-0">
            {{ formatQuantity(item.quantity, item.unit) }}
          </dd>
        </div>

        <template v-if="item.status === 'matched' && item.unitPriceKopecks !== null && item.lineTotalKopecks !== null">
          <div class="sm:pt-4 sm:text-right">
            <dt :class="[LABEL, 'sm:sr-only']">Цена</dt>
            <dd class="mt-0.5 text-sm text-slate-900 tabular-nums sm:mt-0">
              {{ formatMoney(item.unitPriceKopecks) }}
              <span class="block text-xs text-slate-500">за {{ item.unit }}</span>
            </dd>
          </div>
          <div class="text-right sm:pt-4">
            <dt :class="[LABEL, 'sm:sr-only']">Сумма</dt>
            <dd class="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums sm:mt-0">
              {{ formatMoney(item.lineTotalKopecks) }}
            </dd>
          </div>
        </template>

        <!-- Цены нет: пишем словами, чтобы пустое место не читалось как «бесплатно». -->
        <div v-else class="col-span-2 text-right sm:pt-4">
          <dt :class="[LABEL, 'sm:sr-only']">Цена и сумма</dt>
          <dd class="mt-0.5 text-sm text-slate-500 sm:mt-0">
            {{ item.status === 'pending' ? pending.price : 'В счёт и итог не входит' }}
          </dd>
        </div>
      </dl>
    </div>
  </li>
</template>
