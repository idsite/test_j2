<script setup lang="ts">
import { UiCard, UiStepper, type StepperStep } from '@cabinet/ui';

defineProps<{ steps: StepperStep[] }>();
</script>

<template>
  <UiCard title="Этапы обработки заявки">
    <UiStepper :steps="steps" label="Этапы обработки заявки" />
    <p class="mt-4 border-t border-slate-100 pt-3 text-[13px] leading-relaxed text-slate-500">
      Здесь — работа над заявкой. Оплата идёт отдельно: её статус и счёт — в блоке «Оплата и счёт».
    </p>
  </UiCard>
</template>
