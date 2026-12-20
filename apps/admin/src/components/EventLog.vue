<script setup lang="ts">
import type { OrderEvent } from '@cabinet/api-client';
import { UiCard, UiIcon, formatDate, toneIcon } from '@cabinet/ui';
import { computed } from 'vue';
import { EVENT } from '../labels';

const props = defineProps<{ events: OrderEvent[] }>();

/** Свежие события сверху. */
const events = computed(() => [...props.events].reverse());
</script>

<template>
  <UiCard title="Журнал событий" subtitle="Все изменения по заявке, новые сверху">
    <p v-if="!events.length" class="text-sm text-slate-600">Событий пока нет.</p>
    <ol v-else class="flex flex-col gap-3">
      <li v-for="event in events" :key="event.id" class="flex gap-3">
        <UiIcon :name="EVENT[event.kind].icon" :size="16" class="mt-0.5 shrink-0" :class="toneIcon[EVENT[event.kind].tone]" />
        <div class="min-w-0">
          <p class="text-sm break-words text-slate-900">{{ event.message }}</p>
          <p class="text-xs text-slate-500">
            <time :datetime="event.at">{{ formatDate(event.at, 'datetime') }}</time>
          </p>
        </div>
      </li>
    </ol>
  </UiCard>
</template>
