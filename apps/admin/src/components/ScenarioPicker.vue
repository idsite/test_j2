<script setup lang="ts">
import { ApiError, type DemoState, type ScenarioKey } from '@cabinet/api-client';
import { UiButton, UiIcon } from '@cabinet/ui';
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { api } from '../api';

/**
 * Готовые состояния учебной заявки — тот же переключатель, что в демо-панели кабинета.
 * Инструмент прототипа: показывается только при включённом демо-режиме и только для учебной заявки.
 */
const props = defineProps<{ orderNumber: string; orderVersion: string }>();

const emit = defineEmits<{ changed: [] }>();

const state = shallowRef<DemoState | null>(null);
const selected = ref<ScenarioKey | ''>('');
const applying = ref(false);
const failure = ref<string | null>(null);

const visible = computed(() => state.value !== null && state.value.orderNumber === props.orderNumber);
const description = computed(
  () => state.value?.scenarios.find((scenario) => scenario.key === selected.value)?.description ?? null,
);

async function load(): Promise<void> {
  try {
    state.value = await api.demo.getState();
    selected.value = state.value?.activeKey ?? '';
  } catch {
    // Блок необязателен: ошибку загрузки покажет сама страница заявки.
  }
}

async function apply(): Promise<void> {
  if (!selected.value || applying.value) return;
  applying.value = true;
  failure.value = null;
  try {
    state.value = await api.demo.apply(selected.value);
    emit('changed');
  } catch (cause) {
    failure.value = cause instanceof ApiError ? cause.message : 'Не удалось применить сценарий.';
  } finally {
    applying.value = false;
  }
}

onMounted(load);
watch(() => props.orderVersion, load);
</script>

<template>
  <section
    v-if="visible && state"
    class="rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-4 sm:p-5"
    aria-label="Демо-сценарии"
  >
    <h2 class="flex items-center gap-2 text-base font-semibold text-slate-900">
      <UiIcon name="flask" :size="18" class="text-amber-600" />
      Демо-сценарии
    </h2>
    <p class="mt-1 text-sm leading-relaxed text-slate-700">
      Привести учебную заявку к готовому состоянию. Текущие изменения по ней будут заменены.
    </p>

    <label for="scenario" class="sr-only">Сценарий</label>
    <select
      id="scenario"
      v-model="selected"
      class="mt-3 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
      :disabled="applying"
    >
      <option value="" disabled>Изменено вручную — выберите сценарий</option>
      <option v-for="(scenario, index) in state.scenarios" :key="scenario.key" :value="scenario.key">
        {{ index + 1 }}. {{ scenario.title }}
      </option>
    </select>
    <p v-if="failure" class="mt-2 text-xs text-rose-700">{{ failure }}</p>
    <p v-else-if="description" class="mt-2 text-xs leading-relaxed text-slate-600">{{ description }}</p>

    <UiButton class="mt-3" variant="secondary" size="sm" block :disabled="!selected" :loading="applying" @click="apply">
      Применить сценарий
    </UiButton>
  </section>
</template>
