<script setup lang="ts">
import type { ActionAvailability, AdminOrder, OrderAction } from '@cabinet/api-client';
import { UiButton, UiCard } from '@cabinet/ui';
import { computed, ref, watch } from 'vue';
import { ACTION, ORDER_STATUS } from '../labels';

/**
 * Действия по заявке. Список приходит с сервера: показываем только переходы текущего этапа,
 * недоступные — выключенными и с причиной, чтобы было понятно, что сделать сначала.
 */
const props = defineProps<{ order: AdminOrder; busy: boolean }>();

const emit = defineEmits<{ run: [action: OrderAction, reason?: string] }>();

const cancelling = ref(false);
const reason = ref('');
const reasonMissing = ref(false);

const main = computed(() => props.order.actions.filter((entry) => entry.action !== 'cancel'));
const cancel = computed(() => props.order.actions.find((entry) => entry.action === 'cancel') ?? null);
const blocked = computed(() => props.order.actions.filter((entry): entry is ActionAvailability & { reason: string } => !entry.allowed && entry.reason !== null));

function confirmCancel(): void {
  const text = reason.value.trim();
  reasonMissing.value = text === '';
  if (text) emit('run', 'cancel', text);
}

function closeCancel(): void {
  cancelling.value = false;
  reason.value = '';
  reasonMissing.value = false;
}

// После перехода набор действий другой — форму отмены закрываем.
watch(() => props.order.status, closeCancel);
</script>

<template>
  <UiCard title="Что сделать">
    <p class="text-sm leading-relaxed text-slate-600">{{ ORDER_STATUS[order.status].hint }}</p>

    <div v-if="order.actions.length" class="mt-4 flex flex-col gap-2">
      <UiButton
        v-for="entry in main"
        :key="entry.action"
        block
        :disabled="!entry.allowed || busy"
        @click="emit('run', entry.action)"
      >
        {{ ACTION[entry.action].label }}
      </UiButton>

      <UiButton
        v-if="cancel && !cancelling"
        variant="danger"
        block
        :disabled="!cancel.allowed || busy"
        @click="cancelling = true"
      >
        {{ ACTION.cancel.label }}
      </UiButton>

      <form
        v-if="cancel && cancelling"
        class="rounded-xl border border-rose-200 bg-rose-50 p-3"
        novalidate
        @submit.prevent="confirmCancel"
      >
        <label for="cancel-reason" class="text-xs font-medium text-slate-700">
          Причина отмены — её увидит покупатель
        </label>
        <textarea
          id="cancel-reason"
          v-model="reason"
          rows="3"
          maxlength="500"
          class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          :aria-invalid="reasonMissing ? true : undefined"
          placeholder="Например: покупатель отказался от заказа"
        />
        <p v-if="reasonMissing" class="mt-1 text-xs text-rose-700">Укажите причину отмены.</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <UiButton type="submit" variant="danger" size="sm" :loading="busy">Отменить заявку</UiButton>
          <UiButton variant="secondary" size="sm" :disabled="busy" @click="closeCancel">Не отменять</UiButton>
        </div>
      </form>
    </div>

    <ul v-if="blocked.length" class="mt-3 flex flex-col gap-1.5 text-xs leading-relaxed text-slate-500">
      <li v-for="entry in blocked" :key="entry.action">
        <span class="font-medium text-slate-600">«{{ ACTION[entry.action].label }}» недоступно:</span>
        {{ entry.reason }}
      </li>
    </ul>
  </UiCard>
</template>
