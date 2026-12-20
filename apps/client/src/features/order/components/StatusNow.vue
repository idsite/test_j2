<script setup lang="ts">
import { formatMoney, UiButton, UiCallout, UiCard, UiIcon, type IconName, type Tone } from '@cabinet/ui';
import { computed } from 'vue';
import type { ActionView, OrderView } from '../order-view';

const props = defineProps<{
  view: OrderView;
  cancelled: boolean;
  /** Ссылка на PDF счёта из блока действия. */
  invoiceUrl: string | null;
}>();

const LOOK: Record<ActionView['kind'], { tone: Tone; icon: IconName }> = {
  required: { tone: 'warning', icon: 'alert' },
  optional: { tone: 'info', icon: 'wallet' },
  none: { tone: 'neutral', icon: 'check-circle' },
};

const look = computed(() => (props.cancelled ? { tone: 'neutral' as const, icon: 'ban' as const } : LOOK[props.view.action.kind]));
</script>

<template>
  <UiCard>
    <p class="text-xs font-medium tracking-wide text-slate-500 uppercase">Что сейчас происходит</p>
    <h2 class="mt-1.5 text-xl font-semibold text-slate-900">{{ view.now.title }}</h2>
    <p class="mt-2 text-[15px] leading-relaxed text-slate-700">{{ view.now.text }}</p>

    <UiCallout class="mt-4" :tone="look.tone" :icon="look.icon" :title="view.action.title">
      {{ view.action.text }}
      <template v-if="view.action.invoice && invoiceUrl" #actions>
        <UiButton :href="invoiceUrl" download size="lg" class="w-full sm:w-auto">
          <template #icon><UiIcon name="download" :size="18" /></template>
          Скачать счёт (PDF)
        </UiButton>
        <span class="text-center text-xs text-slate-600 tabular-nums sm:text-right">
          {{ view.action.invoice.number }} · {{ formatMoney(view.action.invoice.totalKopecks) }}
        </span>
      </template>
    </UiCallout>
  </UiCard>
</template>
