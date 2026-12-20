<script setup lang="ts">
import { formatMoney, UiCallout, UiCard, UiStepper, type IconName, type Tone } from '@cabinet/ui';
import { computed } from 'vue';
import type { ActionView, OrderView } from '../order-view';
import InvoiceTile from './InvoiceTile.vue';

/**
 * Главный блок страницы — ответ на «что с моей заявкой» одним взглядом:
 * что происходит, на каком этапе работа, нужно ли что-то сделать и где счёт.
 */
const props = defineProps<{
  view: OrderView;
  cancelled: boolean;
  /** Строит ссылку на PDF по идентификатору счёта. */
  invoiceUrl: (invoiceId: number) => string;
}>();

const LOOK: Record<ActionView['kind'], { tone: Tone; icon: IconName }> = {
  required: { tone: 'warning', icon: 'alert' },
  optional: { tone: 'info', icon: 'wallet' },
  none: { tone: 'neutral', icon: 'check-circle' },
};

const look = computed(() => (props.cancelled ? { tone: 'neutral' as const, icon: 'ban' as const } : LOOK[props.view.action.kind]));
</script>

<template>
  <UiCard aria-label="Что сейчас происходит с заявкой">
    <h2 class="text-xl font-semibold text-slate-900 sm:text-2xl">{{ view.now.title }}</h2>

    <!-- Этапы — только о работе над заявкой. Оплата в них не шаг: о ней говорит плашка ниже. -->
    <UiStepper class="mt-5 sm:mt-6" :steps="view.steps" label="Этапы обработки заявки" />

    <p class="mt-5 max-w-3xl text-[15px] leading-relaxed text-slate-700 sm:mt-6">{{ view.now.text }}</p>

    <!-- Что нужно от покупателя и всё об оплате: счета лежат здесь же, отдельного блока оплаты нет. -->
    <UiCallout class="mt-4" :tone="look.tone" :icon="look.icon" :title="view.action.title">
      {{ view.action.text }}

      <template v-if="view.invoices.length" #footer>
        <ul class="flex flex-col gap-2" aria-label="Счета по заявке">
          <InvoiceTile
            v-for="entry in view.invoices"
            :key="entry.invoice.id"
            :entry="entry"
            :url="invoiceUrl(entry.invoice.id)"
          />
        </ul>

        <dl v-if="view.paymentSummary" class="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <div class="flex gap-1.5">
            <dt class="text-slate-600">Оплачено:</dt>
            <dd class="font-semibold text-slate-900 tabular-nums">{{ formatMoney(view.paymentSummary.paidKopecks) }}</dd>
          </div>
          <div class="flex gap-1.5">
            <dt class="text-slate-600">К оплате:</dt>
            <dd class="font-semibold text-slate-900 tabular-nums">{{ formatMoney(view.paymentSummary.dueKopecks) }}</dd>
          </div>
        </dl>

        <p v-if="view.invoiceDisclaimer" class="mt-3 text-xs leading-relaxed text-slate-500">
          {{ view.invoiceDisclaimer }}
        </p>
      </template>
    </UiCallout>
  </UiCard>
</template>
