<script setup lang="ts">
import { ApiError, type DemoState, type ScenarioKey } from '@cabinet/api-client';
import { UiIcon } from '@cabinet/ui';
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { ADMIN_URL, api } from '../../api';

/**
 * Демо-панель: переключает учебную заявку между готовыми состояниями, чтобы можно было оценить,
 * как меняется интерфейс. Это инструмент прототипа, а не часть кабинета: оформлена отдельно
 * и показывается, только если на сервере включён демо-режим.
 */
const props = defineProps<{
  /** Номер открытой заявки: панель показывается только для учебной. */
  orderNumber: string;
  /** Меняется при любом изменении заявки — по нему обновляем отметку активного сценария. */
  orderVersion: string | null;
}>();

const emit = defineEmits<{ changed: [] }>();

const state = shallowRef<DemoState | null>(null);
const applying = ref<ScenarioKey | null>(null);
const failure = ref<string | null>(null);

const visible = computed(() => state.value !== null && state.value.orderNumber === props.orderNumber);
const active = computed(() => state.value?.scenarios.find((scenario) => scenario.key === state.value?.activeKey) ?? null);

async function load(): Promise<void> {
  try {
    state.value = await api.demo.getState();
  } catch {
    // Панель необязательна: если сервер недоступен, кабинет сам покажет ошибку загрузки заявки.
  }
}

async function apply(key: ScenarioKey): Promise<void> {
  if (applying.value) return;
  applying.value = key;
  failure.value = null;
  try {
    state.value = await api.demo.apply(key);
    emit('changed');
  } catch (cause) {
    failure.value = cause instanceof ApiError ? cause.message : 'Не удалось переключить сценарий.';
  } finally {
    applying.value = null;
  }
}

function onSelect(event: Event): void {
  const key = (event.target as HTMLSelectElement).value as ScenarioKey | '';
  if (key) void apply(key);
}

onMounted(load);
// Заявку могли изменить в админке — тогда активного сценария больше нет.
watch(() => props.orderVersion, load);
</script>

<template>
  <section
    v-if="visible && state"
    class="border-b-2 border-dashed border-amber-400 bg-slate-900 text-slate-100"
    aria-label="Демо-режим"
  >
    <div class="mx-auto w-full max-w-7xl px-4 py-3 sm:px-6">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span
          class="inline-flex items-center gap-1.5 rounded-md bg-amber-400 px-2 py-0.5 text-xs font-semibold text-slate-900"
        >
          <UiIcon name="flask" :size="13" />
          Демо-режим
        </span>
        <p class="text-[13px] text-slate-300">
          Переключатель состояний заявки для оценки интерфейса. В настоящем кабинете этой панели нет.
        </p>
        <a
          :href="`${ADMIN_URL}/orders/${encodeURIComponent(orderNumber)}`"
          target="_blank"
          rel="noopener noreferrer"
          class="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-amber-300 underline-offset-2 hover:underline"
        >
          Изменить вручную в админке
          <UiIcon name="external" :size="13" />
        </a>
      </div>

      <!-- На телефоне — системный список: десять кнопок в ряд там не помещаются. -->
      <label class="mt-3 block md:hidden">
        <span class="sr-only">Состояние заявки</span>
        <select
          class="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2.5 text-sm text-white"
          :value="state.activeKey ?? ''"
          :disabled="applying !== null"
          @change="onSelect"
        >
          <option v-if="!state.activeKey" value="" disabled>Изменено вручную в админке</option>
          <option v-for="(scenario, index) in state.scenarios" :key="scenario.key" :value="scenario.key">
            {{ index + 1 }}. {{ scenario.title }}
          </option>
        </select>
      </label>

      <div class="mt-3 hidden flex-wrap gap-1.5 md:flex" role="group" aria-label="Состояние заявки">
        <button
          v-for="(scenario, index) in state.scenarios"
          :key="scenario.key"
          type="button"
          class="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors disabled:cursor-wait"
          :class="
            scenario.key === state.activeKey
              ? 'bg-white text-slate-900'
              : 'bg-slate-800 text-slate-200 ring-1 ring-slate-700 ring-inset hover:bg-slate-700'
          "
          :aria-pressed="scenario.key === state.activeKey"
          :disabled="applying !== null"
          :title="scenario.description"
          @click="apply(scenario.key)"
        >
          <span class="text-slate-400 tabular-nums" aria-hidden="true">{{ index + 1 }}</span>
          {{ scenario.title }}
        </button>
      </div>

      <p class="mt-2 text-[13px] leading-relaxed text-slate-400" aria-live="polite">
        <template v-if="failure">{{ failure }}</template>
        <template v-else-if="active">{{ active.description }}</template>
        <template v-else>Заявку изменили вручную в админке — выберите сценарий, чтобы вернуться к готовому состоянию.</template>
      </p>
    </div>
  </section>
</template>
