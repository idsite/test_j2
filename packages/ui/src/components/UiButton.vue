<script setup lang="ts">
import { computed } from 'vue';

/**
 * Кнопка. С `href` рендерится ссылкой — так работает скачивание файла
 * и открытие в новой вкладке без JavaScript.
 */
const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    href?: string;
    /** Скачать файл по ссылке. Строка задаёт имя файла. */
    download?: boolean | string;
    target?: string;
    type?: 'button' | 'submit';
    disabled?: boolean;
    loading?: boolean;
    /** Растянуть на всю ширину. */
    block?: boolean;
  }>(),
  { variant: 'primary', size: 'md', type: 'button' },
);

const VARIANTS = {
  primary: 'bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800',
  secondary: 'bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 active:bg-slate-100',
  ghost: 'text-brand-700 hover:bg-brand-50 active:bg-brand-100',
  danger: 'bg-white text-rose-700 ring-1 ring-inset ring-rose-300 hover:bg-rose-50 active:bg-rose-100',
} as const;

const SIZES = {
  sm: 'min-h-8 gap-1.5 rounded-lg px-3 text-sm',
  md: 'min-h-10 gap-2 rounded-xl px-4 text-sm',
  lg: 'min-h-12 gap-2 rounded-xl px-5 text-base',
} as const;

const inactive = computed(() => props.disabled || props.loading);

const classes = computed(() => [
  // py и text-center — на случай, если длинная подпись переносится на две строки.
  'inline-flex items-center justify-center py-1.5 text-center leading-tight font-medium transition-colors select-none',
  VARIANTS[props.variant],
  SIZES[props.size],
  props.block ? 'w-full' : '',
  inactive.value ? 'pointer-events-none opacity-50' : 'cursor-pointer',
]);

const linkAttrs = computed(() => ({
  // Отключённая ссылка остаётся в разметке, но без адреса.
  href: inactive.value ? undefined : props.href,
  download: props.download === true ? '' : props.download || undefined,
  target: props.target,
  rel: props.target === '_blank' ? 'noopener noreferrer' : undefined,
  'aria-disabled': inactive.value ? (true as const) : undefined,
}));
</script>

<template>
  <a v-if="href !== undefined" v-bind="linkAttrs" :class="classes">
    <slot name="icon" />
    <span><slot /></span>
  </a>
  <button v-else :type="type" :disabled="inactive" :aria-busy="loading || undefined" :class="classes">
    <span
      v-if="loading"
      class="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
      aria-hidden="true"
    />
    <slot v-else name="icon" />
    <span><slot /></span>
  </button>
</template>
