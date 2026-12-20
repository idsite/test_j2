<script setup lang="ts">
import UiIcon from './UiIcon.vue';

/**
 * Этапы процесса. На телефоне — вертикальный список, на широком экране — горизонтальная линия.
 * Состояние каждого этапа дублируется скрытым текстом для экранных дикторов.
 */
export type StepState =
  /** Этап пройден. */
  | 'done'
  /** Этап в основном пройден, но часть работы продолжается. */
  | 'partial'
  | 'current'
  | 'upcoming'
  /** Процесс остановлен на этом этапе. */
  | 'stopped';

export interface StepperStep {
  key: string;
  title: string;
  state: StepState;
  /** Короткое пояснение: дата, прогресс или что нужно для перехода. */
  caption?: string | null;
}

defineProps<{ steps: StepperStep[]; label?: string }>();

const STATE_LABEL: Record<StepState, string> = {
  done: 'Пройден',
  partial: 'Пройден частично',
  current: 'Текущий этап',
  upcoming: 'Впереди',
  stopped: 'Остановлен',
};

const MARKER: Record<StepState, string> = {
  done: 'border-emerald-600 bg-emerald-600 text-white',
  partial: 'border-emerald-600 bg-white text-emerald-700',
  current: 'border-brand-600 bg-white text-brand-700 ring-4 ring-brand-100',
  upcoming: 'border-slate-300 bg-white text-slate-400',
  stopped: 'border-slate-500 bg-slate-500 text-white',
};

/** Линия после этапа закрашена, если он пройден. */
const lineClass = (state: StepState): string =>
  state === 'done' || state === 'partial' ? 'bg-emerald-500' : 'bg-slate-200';
</script>

<template>
  <ol class="flex flex-col sm:flex-row" :aria-label="label">
    <li
      v-for="(step, index) in steps"
      :key="step.key"
      class="relative flex gap-3 pb-5 last:pb-0 sm:flex-1 sm:flex-col sm:gap-2.5 sm:pb-0 sm:pr-3 sm:last:pr-0"
      :aria-current="step.state === 'current' ? 'step' : undefined"
    >
      <!-- Соединительная линия: вертикальная на телефоне, горизонтальная на широком экране. -->
      <span
        v-if="index < steps.length - 1"
        class="absolute top-8 bottom-0 left-[13px] w-0.5 rounded-full sm:top-[13px] sm:right-0 sm:bottom-auto sm:left-9 sm:h-0.5 sm:w-auto"
        :class="lineClass(step.state)"
        aria-hidden="true"
      />

      <span
        class="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold"
        :class="MARKER[step.state]"
        aria-hidden="true"
      >
        <UiIcon v-if="step.state === 'done'" name="check" :size="15" />
        <UiIcon v-else-if="step.state === 'partial'" name="more" :size="15" />
        <UiIcon v-else-if="step.state === 'stopped'" name="x" :size="15" />
        <span v-else-if="step.state === 'current'" class="size-2.5 rounded-full bg-brand-600" />
        <template v-else>{{ index + 1 }}</template>
      </span>

      <div class="min-w-0 pt-0.5 sm:pt-0">
        <p
          class="text-sm leading-5 font-medium"
          :class="step.state === 'upcoming' ? 'text-slate-500' : 'text-slate-900'"
        >
          {{ step.title }}
          <span class="sr-only">— {{ STATE_LABEL[step.state] }}.</span>
        </p>
        <p
          v-if="step.caption"
          class="mt-0.5 text-[13px] leading-5"
          :class="step.state === 'current' ? 'font-medium text-brand-700' : 'text-slate-500'"
        >
          {{ step.caption }}
        </p>
      </div>
    </li>
  </ol>
</template>
