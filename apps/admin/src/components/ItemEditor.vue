<script setup lang="ts">
import type { OrderItem, UpdateItemInput } from '@cabinet/api-client';
import { UiButton, formatMoney, formatQuantity } from '@cabinet/ui';
import { computed, reactive, ref } from 'vue';
import { parseRubles, rublesInputValue } from '../money-input';

/** Форма подбора: какой товар поставщика предлагаем по позиции клиента. */
const props = defineProps<{ item: OrderItem; busy: boolean }>();

const emit = defineEmits<{ save: [input: UpdateItemInput]; cancel: [] }>();

const form = reactive({
  supplierName: props.item.supplierName ?? '',
  supplierSku: props.item.supplierSku ?? '',
  price: rublesInputValue(props.item.unitPriceKopecks),
  shippingEta: props.item.shippingEta ?? '',
});
const submitted = ref(false);

const priceKopecks = computed(() => parseRubles(form.price));
const lineTotal = computed(() =>
  priceKopecks.value === null ? null : Math.round(priceKopecks.value * props.item.quantity),
);

const errors = computed(() => ({
  supplierName: form.supplierName.trim() ? null : 'Укажите товар поставщика.',
  price: priceKopecks.value === null ? 'Укажите цену в рублях, например 1450 или 1450,50.' : null,
}));

function submit(): void {
  submitted.value = true;
  if (errors.value.supplierName || priceKopecks.value === null) return;

  emit('save', {
    status: 'matched',
    supplierName: form.supplierName.trim(),
    supplierSku: form.supplierSku.trim() || undefined,
    unitPriceKopecks: priceKopecks.value,
    shippingEta: form.shippingEta.trim() || undefined,
  });
}

const fieldId = (name: string): string => `item-${props.item.id}-${name}`;
const INPUT =
  'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400';
</script>

<template>
  <form class="rounded-xl border border-brand-200 bg-brand-50/60 p-3 sm:p-4" novalidate @submit.prevent="submit">
    <div class="grid gap-3 sm:grid-cols-2">
      <div class="sm:col-span-2">
        <label :for="fieldId('name')" class="text-xs font-medium text-slate-600">Товар поставщика</label>
        <textarea
          :id="fieldId('name')"
          v-model="form.supplierName"
          rows="2"
          maxlength="300"
          :class="INPUT"
          :aria-invalid="submitted && errors.supplierName ? true : undefined"
          placeholder="Наименование из каталога поставщика"
        />
        <p v-if="submitted && errors.supplierName" class="mt-1 text-xs text-rose-700">{{ errors.supplierName }}</p>
      </div>

      <div>
        <label :for="fieldId('sku')" class="text-xs font-medium text-slate-600">Артикул</label>
        <input :id="fieldId('sku')" v-model="form.supplierSku" type="text" maxlength="60" :class="INPUT" />
      </div>

      <div>
        <label :for="fieldId('price')" class="text-xs font-medium text-slate-600">
          Цена за {{ item.unit }}, ₽
        </label>
        <input
          :id="fieldId('price')"
          v-model="form.price"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          :class="INPUT"
          :aria-invalid="submitted && errors.price ? true : undefined"
          placeholder="1450,00"
        />
        <p v-if="submitted && errors.price" class="mt-1 text-xs text-rose-700">{{ errors.price }}</p>
      </div>

      <div class="sm:col-span-2">
        <label :for="fieldId('eta')" class="text-xs font-medium text-slate-600">Срок отгрузки (если известен)</label>
        <input
          :id="fieldId('eta')"
          v-model="form.shippingEta"
          type="text"
          maxlength="120"
          :class="INPUT"
          placeholder="Например: 3–5 рабочих дней"
        />
      </div>
    </div>

    <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-slate-600">
        {{ formatQuantity(item.quantity, item.unit) }} ×
        {{ priceKopecks === null ? '…' : formatMoney(priceKopecks) }} =
        <span class="font-semibold text-slate-900 tabular-nums">
          {{ lineTotal === null ? '…' : formatMoney(lineTotal) }}
        </span>
      </p>
      <div class="flex gap-2">
        <UiButton variant="secondary" size="sm" :disabled="busy" @click="emit('cancel')">Отмена</UiButton>
        <UiButton type="submit" size="sm" :loading="busy">Сохранить подбор</UiButton>
      </div>
    </div>
  </form>
</template>
