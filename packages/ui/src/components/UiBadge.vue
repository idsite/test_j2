<script setup lang="ts">
import { toneDot, toneSoft, type Tone } from '../tones';

/** Статус-бейдж. Цвет дублируется текстом, а не заменяет его. */
withDefaults(
  defineProps<{
    tone?: Tone;
    /** Цветная точка слева. */
    dot?: boolean;
    size?: 'sm' | 'md';
  }>(),
  { tone: 'neutral', size: 'md' },
);
</script>

<template>
  <span
    class="inline-flex max-w-full items-center gap-1.5 rounded-full font-medium ring-1 ring-inset"
    :class="[toneSoft[tone], size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-[13px] leading-5']"
  >
    <span v-if="dot" class="size-1.5 shrink-0 rounded-full" :class="toneDot[tone]" aria-hidden="true" />
    <slot />
  </span>
</template>
