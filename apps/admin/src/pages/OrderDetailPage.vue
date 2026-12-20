<script setup lang="ts">
import type { Invoice, OrderAction, UpdateItemInput } from '@cabinet/api-client';
import {
  UiBadge,
  UiButton,
  UiCallout,
  UiCard,
  UiDescriptionList,
  UiIcon,
  UiSkeleton,
  formatDate,
  type DescriptionItem,
} from '@cabinet/ui';
import { computed, toRef } from 'vue';
import { CLIENT_URL, api } from '../api';
import ActionsCard from '../components/ActionsCard.vue';
import EventLog from '../components/EventLog.vue';
import InvoicesCard from '../components/InvoicesCard.vue';
import ItemsCard from '../components/ItemsCard.vue';
import ScenarioPicker from '../components/ScenarioPicker.vue';
import { useAdminOrder } from '../composables/useAdminOrder';
import { ORDER_STATUS, PAYMENT_STATUS } from '../labels';

const props = defineProps<{ number: string }>();

const { order, loadError, loading, busy, actionError, refresh, run } = useAdminOrder(toRef(props, 'number'));

const cabinetUrl = computed(() => `${CLIENT_URL}/orders/${encodeURIComponent(props.number)}`);

const payer = computed<DescriptionItem[]>(() => {
  const data = order.value?.payer;
  if (!data) return [];
  return [
    { label: 'Плательщик', value: data.name },
    { label: 'ИНН', value: data.inn, numeric: true },
    ...(data.kpp ? [{ label: 'КПП', value: data.kpp, numeric: true }] : []),
    { label: 'Адрес', value: data.address },
    { label: 'Email', value: data.email },
  ];
});

function runAction(action: OrderAction, reason?: string): void {
  void run(() =>
    action === 'publish_offer'
      ? api.admin.publishOffer(props.number)
      : api.admin.transition(props.number, action, reason),
  );
}

const saveItem = (itemId: number, input: UpdateItemInput): Promise<boolean> =>
  run(() => api.admin.updateItem(props.number, itemId, input));

function payInvoice(invoice: Invoice): void {
  void run(() => api.admin.payInvoice(props.number, invoice.id));
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <RouterLink
      to="/orders"
      class="inline-flex items-center gap-1.5 self-start text-sm font-medium text-brand-700 underline-offset-2 hover:underline"
    >
      <UiIcon name="arrow-left" :size="15" />
      Все заявки
    </RouterLink>

    <div v-if="loading && !order" class="flex flex-col gap-4" aria-busy="true">
      <UiSkeleton class="h-8 w-64" />
      <UiSkeleton class="h-40 w-full" />
      <UiSkeleton class="h-64 w-full" />
    </div>

    <UiCallout v-else-if="!order && loadError?.isNotFound" tone="neutral" title="Заявка не найдена">
      Заявки № {{ number }} нет. Проверьте номер или вернитесь к списку.
    </UiCallout>

    <UiCallout v-else-if="!order" tone="danger" title="Не удалось загрузить заявку">
      {{ loadError?.message }}
      <template #actions>
        <UiButton variant="secondary" size="sm" @click="refresh">Повторить</UiButton>
      </template>
    </UiCallout>

    <template v-else>
      <header class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div class="min-w-0">
          <h1 class="text-2xl font-semibold text-slate-900">Заявка № {{ order.number }}</h1>
          <p class="mt-1 text-sm text-slate-600">
            {{ order.payer.name }} · принята {{ formatDate(order.receivedAt, 'full') }}
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <UiBadge :tone="ORDER_STATUS[order.status].tone" dot>
              Обработка: {{ ORDER_STATUS[order.status].label }}
            </UiBadge>
            <UiBadge :tone="PAYMENT_STATUS[order.paymentStatus].tone" dot>
              Оплата: {{ PAYMENT_STATUS[order.paymentStatus].label }}
            </UiBadge>
          </div>
        </div>
        <UiButton variant="secondary" :href="cabinetUrl" target="_blank">
          <template #icon><UiIcon name="external" :size="16" /></template>
          Кабинет покупателя
        </UiButton>
      </header>

      <UiCallout v-if="actionError" tone="danger" title="Действие не выполнено" role="alert">
        {{ actionError }}
        <template #actions>
          <UiButton variant="secondary" size="sm" @click="actionError = null">Понятно</UiButton>
        </template>
      </UiCallout>

      <UiCallout v-if="loadError" tone="warning" compact>
        Нет связи с сервером — данные могли устареть. Обновим автоматически, когда связь вернётся.
      </UiCallout>

      <UiCallout v-if="order.status === 'cancelled' && order.cancelReason" tone="neutral" title="Причина отмены" compact>
        {{ order.cancelReason }}
      </UiCallout>

      <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div class="flex min-w-0 flex-col gap-5">
          <ItemsCard :order="order" :busy="busy" :save="saveItem" />
          <EventLog :events="order.events" />
        </div>

        <!-- На телефоне действия идут первыми: сотруднику важнее всего, что сделать сейчас. -->
        <aside class="order-first flex min-w-0 flex-col gap-5 lg:order-none">
          <ActionsCard :order="order" :busy="busy" @run="runAction" />
          <InvoicesCard :order="order" :busy="busy" @pay="payInvoice" />
          <UiCard title="Реквизиты плательщика">
            <UiDescriptionList :items="payer" />
          </UiCard>
          <ScenarioPicker :order-number="order.number" :order-version="order.updatedAt" @changed="refresh" />
        </aside>
      </div>
    </template>
  </div>
</template>
