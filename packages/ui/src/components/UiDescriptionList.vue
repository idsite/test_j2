<script setup lang="ts">
/** Список «название — значение», например реквизиты. */
export interface DescriptionItem {
  label: string;
  value: string;
  /** Цифровые значения (ИНН, КПП) — моноширинными цифрами. */
  numeric?: boolean;
}

defineProps<{ items: DescriptionItem[] }>();
</script>

<template>
  <dl class="flex flex-col gap-3">
    <div v-for="item in items" :key="item.label" class="min-w-0">
      <dt class="text-xs font-medium tracking-wide text-slate-500 uppercase">{{ item.label }}</dt>
      <dd class="mt-0.5 text-sm break-words text-slate-900" :class="item.numeric ? 'tabular-nums' : ''">
        {{ item.value }}
      </dd>
    </div>
  </dl>
</template>
