<script setup lang="ts">
import type { AdminOrder, OrderItem, UpdateItemInput } from '@cabinet/api-client';
import { UiBadge, UiButton, UiCard, UiIcon, countOf, formatMoney, formatQuantity } from '@cabinet/ui';
import { computed, ref, watch } from 'vue';
import { ITEM_STATUS } from '../labels';
import ItemEditor from './ItemEditor.vue';

const props = defineProps<{
  order: AdminOrder;
  busy: boolean;
  /** Сохраняет изменение позиции; true — успех. */
  save: (itemId: number, input: UpdateItemInput) => Promise<boolean>;
}>();

const editingId = ref<number | null>(null);
const locked = computed(() => new Set(props.order.lockedItemIds));

const subtitle = computed(() => {
  const { totals } = props.order;
  const parts = [`Подобрано ${totals.pricedCount} из ${totals.totalCount}`];
  if (totals.pendingCount > 0) parts.push(`ждут подбора: ${totals.pendingCount}`);
  if (totals.unavailableCount > 0) parts.push(`нет в наличии: ${totals.unavailableCount}`);
  return parts.join(' · ');
});

/** Почему позицию сейчас нельзя менять; null — можно. */
function lockReason(item: OrderItem): string | null {
  if (locked.value.has(item.id)) return 'Оплачена — изменить нельзя';
  if (props.order.itemsEditable) return null;
  return props.order.status === 'received' ? 'Сначала возьмите заявку в работу' : 'Подбор закрыт';
}

async function saveMatch(item: OrderItem, input: UpdateItemInput): Promise<void> {
  if (await props.save(item.id, input)) editingId.value = null;
}

// Заявку могли изменить извне (сценарий, другой сотрудник): закрываем форму, если править позицию уже нельзя.
watch(
  () => props.order,
  (order) => {
    const item = order.items.find((candidate) => candidate.id === editingId.value);
    if (!item || lockReason(item) !== null) editingId.value = null;
  },
);
</script>

<template>
  <UiCard title="Позиции заявки" :subtitle="subtitle" flush>
    <ul class="divide-y divide-slate-200 border-t border-slate-200">
      <li v-for="item in order.items" :key="item.id" class="px-4 py-4 sm:px-5">
        <div class="flex gap-3">
          <span class="w-5 shrink-0 pt-0.5 text-sm text-slate-400 tabular-nums">{{ item.position }}</span>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
              <div class="min-w-0">
                <p class="text-xs font-medium text-slate-500">Запрос клиента</p>
                <p class="text-sm font-medium break-words text-slate-900">{{ item.clientName }}</p>
                <p class="mt-0.5 text-sm text-slate-500">{{ formatQuantity(item.quantity, item.unit) }}</p>
              </div>
              <UiBadge :tone="ITEM_STATUS[item.status].tone" size="sm" dot>
                {{ ITEM_STATUS[item.status].label }}
              </UiBadge>
            </div>

            <ItemEditor
              v-if="editingId === item.id"
              class="mt-3"
              :item="item"
              :busy="busy"
              @save="saveMatch(item, $event)"
              @cancel="editingId = null"
            />

            <template v-else>
              <div v-if="item.status === 'matched'" class="mt-3 flex gap-2 rounded-xl bg-slate-50 p-3">
                <UiIcon name="corner-down-right" :size="16" class="mt-0.5 shrink-0 text-slate-400" />
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-medium text-slate-500">Товар поставщика</p>
                  <p class="text-sm break-words text-slate-900">{{ item.supplierName }}</p>
                  <p class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-slate-600">
                    <span v-if="item.supplierSku">арт. {{ item.supplierSku }}</span>
                    <span v-if="item.unitPriceKopecks !== null" class="tabular-nums">
                      {{ formatMoney(item.unitPriceKopecks) }} за {{ item.unit }}
                    </span>
                    <span v-if="item.lineTotalKopecks !== null" class="font-medium text-slate-900 tabular-nums">
                      Сумма: {{ formatMoney(item.lineTotalKopecks) }}
                    </span>
                    <span v-if="item.shippingEta">Отгрузка: {{ item.shippingEta }}</span>
                  </p>
                </div>
              </div>
              <p v-else-if="item.status === 'unavailable'" class="mt-2 text-sm text-slate-600">
                Покупателю показано: «Не можем предложить». В счёт и итог позиция не входит.
                <template v-if="item.note"> Комментарий: {{ item.note }}</template>
              </p>

              <div class="mt-3 flex flex-wrap items-center gap-2">
                <template v-if="lockReason(item) === null">
                  <UiButton
                    :variant="item.status === 'pending' ? 'primary' : 'secondary'"
                    size="sm"
                    :disabled="busy"
                    @click="editingId = item.id"
                  >
                    {{ item.status === 'matched' ? 'Изменить подбор' : 'Подобрать товар' }}
                  </UiButton>
                  <UiButton
                    v-if="item.status !== 'unavailable'"
                    variant="secondary"
                    size="sm"
                    :disabled="busy"
                    @click="save(item.id, { status: 'unavailable' })"
                  >
                    Нет в наличии
                  </UiButton>
                  <UiButton
                    v-if="item.status !== 'pending'"
                    variant="ghost"
                    size="sm"
                    :disabled="busy"
                    @click="save(item.id, { status: 'pending' })"
                  >
                    Вернуть в подбор
                  </UiButton>
                </template>
                <p v-else class="text-xs text-slate-500">{{ lockReason(item) }}</p>
              </div>
            </template>
          </div>
        </div>
      </li>
    </ul>

    <footer class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-slate-200 px-4 py-4 sm:px-5">
      <p class="text-sm text-slate-600">
        Итого по подобранным ({{ countOf(order.totals.pricedCount, ['позиция', 'позиции', 'позиций']) }})
        <span v-if="!order.totals.isFinal" class="text-slate-500">— для покупателя предварительно</span>
      </p>
      <p class="text-lg font-semibold text-slate-900 tabular-nums">{{ formatMoney(order.totals.pricedTotalKopecks) }}</p>
    </footer>
  </UiCard>
</template>
