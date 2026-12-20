<script setup lang="ts">
import type { Payer } from '@cabinet/api-client';
import { UiCard, UiDescriptionList, type DescriptionItem } from '@cabinet/ui';
import { computed } from 'vue';

const props = defineProps<{ payer: Payer }>();

const items = computed<DescriptionItem[]>(() => [
  { label: 'Организация', value: props.payer.name, wide: true },
  { label: 'ИНН', value: props.payer.inn, numeric: true },
  ...(props.payer.kpp ? [{ label: 'КПП', value: props.payer.kpp, numeric: true }] : []),
  { label: 'Адрес', value: props.payer.address, wide: true },
  { label: 'Электронная почта', value: props.payer.email, wide: true },
]);
</script>

<template>
  <UiCard title="Плательщик" subtitle="На эти реквизиты выставляется счёт">
    <UiDescriptionList :items="items" layout="grid" />
    <p v-if="payer.note" class="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">
      {{ payer.note }}
    </p>
  </UiCard>
</template>
