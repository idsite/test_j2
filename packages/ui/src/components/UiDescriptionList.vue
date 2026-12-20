<script setup lang="ts">
/** Список «название — значение», например реквизиты. */
export interface DescriptionItem {
  label: string;
  value: string;
  /** Цифровые значения (ИНН, КПП) — моноширинными цифрами. */
  numeric?: boolean;
  /** В раскладке `grid` занимает двойную ширину — для длинных значений вроде адреса. */
  wide?: boolean;
}

withDefaults(
  defineProps<{
    items: DescriptionItem[];
    /** stack — значения друг под другом, для узкой колонки; grid — в несколько колонок, для блока на всю ширину. */
    layout?: 'stack' | 'grid';
  }>(),
  { layout: 'stack' },
);
</script>

<template>
  <dl :class="layout === 'grid' ? 'grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4' : 'flex flex-col gap-3'">
    <div
      v-for="item in items"
      :key="item.label"
      class="min-w-0"
      :class="layout === 'grid' && item.wide ? 'col-span-2' : ''"
    >
      <dt class="text-xs font-medium tracking-wide text-slate-500 uppercase">{{ item.label }}</dt>
      <dd class="mt-0.5 text-sm break-words text-slate-900" :class="item.numeric ? 'tabular-nums' : ''">
        {{ item.value }}
      </dd>
    </div>
  </dl>
</template>
