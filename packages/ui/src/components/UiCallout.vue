<script setup lang="ts">
import { toneIcon, tonePanel, type Tone } from '../tones';
import UiIcon, { type IconName } from './UiIcon.vue';

/** Плашка-сообщение: иконка, заголовок, текст и действия. */
withDefaults(
  defineProps<{
    tone?: Tone;
    title?: string;
    icon?: IconName;
    /** Компактный вариант для пояснений внутри карточек. */
    compact?: boolean;
  }>(),
  { tone: 'info' },
);

const DEFAULT_ICON: Record<Tone, IconName> = {
  neutral: 'info',
  info: 'info',
  success: 'check-circle',
  warning: 'alert',
  danger: 'alert',
};
</script>

<template>
  <div class="border" :class="[tonePanel[tone], compact ? 'rounded-xl p-3' : 'rounded-2xl p-4 sm:p-5']">
    <div class="flex gap-3">
      <UiIcon :name="icon ?? DEFAULT_ICON[tone]" :size="compact ? 18 : 22" class="mt-0.5" :class="toneIcon[tone]" />
      <div class="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <!-- Ширина текста ограничена: в плашке на весь экран строка не должна растягиваться. -->
        <div class="max-w-3xl min-w-0">
          <p v-if="title" class="font-semibold text-slate-900" :class="compact ? 'text-sm' : 'text-base'">
            {{ title }}
          </p>
          <div class="text-sm leading-relaxed text-slate-700" :class="title ? 'mt-1' : ''">
            <slot />
          </div>
        </div>
        <div v-if="$slots.actions" class="flex shrink-0 flex-col gap-2 sm:items-end">
          <slot name="actions" />
        </div>
      </div>
    </div>

    <!-- Дополнение под текстом на всю ширину плашки — например, список документов. -->
    <div v-if="$slots.footer" :class="compact ? 'mt-3' : 'mt-4'">
      <slot name="footer" />
    </div>
  </div>
</template>
