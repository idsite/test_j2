<script setup lang="ts">
import type { Payer } from '@cabinet/api-client';
import { UiCard, UiDescriptionList, type DescriptionItem } from '@cabinet/ui';
import { computed } from 'vue';

const props = defineProps<{ payer: Payer }>();

const items = computed<DescriptionItem[]>(() => [
  { label: 'Организация', value: props.payer.name },
  { label: 'ИНН', value: props.payer.inn, numeric: true },
  ...(props.payer.kpp ? [{ label: 'КПП', value: props.payer.kpp, numeric: true }] : []),
  { label: 'Адрес', value: props.payer.address },
  { label: 'Электронная почта', value: props.payer.email },
]);
</script>

<template>
  <UiCard title="Плательщик" subtitle="На эти реквизиты выставляется счёт">
    <UiDescriptionList :items="items" />
    <p v-if="payer.note" class="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">
      {{ payer.note }}
    </p>
  </UiCard>
</template>
