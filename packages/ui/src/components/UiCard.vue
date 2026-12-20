<script setup lang="ts">
/** Карточка-секция с необязательным заголовком и действиями справа от него. */
withDefaults(
  defineProps<{
    title?: string;
    /** Подзаголовок под названием. */
    subtitle?: string;
    /** Убрать внутренние отступы — для списков и таблиц на всю ширину. */
    flush?: boolean;
    as?: string;
  }>(),
  { as: 'section' },
);
</script>

<template>
  <component :is="as" class="rounded-2xl border border-slate-200 bg-white shadow-card">
    <header
      v-if="title || $slots.actions"
      class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-5 sm:pt-5"
      :class="flush ? 'pb-4 sm:pb-5' : ''"
    >
      <div class="min-w-0">
        <h2 v-if="title" class="text-base font-semibold text-slate-900">{{ title }}</h2>
        <p v-if="subtitle" class="mt-0.5 text-sm text-slate-500">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
        <slot name="actions" />
      </div>
    </header>
    <div :class="[flush ? '' : 'p-4 sm:p-5', !flush && (title || $slots.actions) ? 'pt-3 sm:pt-4' : '']">
      <slot />
    </div>
  </component>
</template>
