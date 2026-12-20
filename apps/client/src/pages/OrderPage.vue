<script setup lang="ts">
import { formatDate, UiButton, UiCallout, UiCard, UiSkeleton } from '@cabinet/ui';
import { computed, toRef, watchEffect } from 'vue';
import { api } from '../api';
import DemoPanel from '../features/demo/DemoPanel.vue';
import ItemsList from '../features/order/components/ItemsList.vue';
import OrderHeader from '../features/order/components/OrderHeader.vue';
import PayerCard from '../features/order/components/PayerCard.vue';
import PaymentCard from '../features/order/components/PaymentCard.vue';
import ProcessStepper from '../features/order/components/ProcessStepper.vue';
import StatusNow from '../features/order/components/StatusNow.vue';
import { buildOrderView } from '../features/order/order-view';
import { useOrder } from '../features/order/useOrder';

const props = defineProps<{ number: string }>();

const { order, error, loading, refresh } = useOrder(toRef(props, 'number'));

const view = computed(() => (order.value ? buildOrderView(order.value) : null));
const invoiceUrl = (invoiceId: number): string => api.invoicePdfUrl(props.number, invoiceId);
const actionInvoiceUrl = computed(() => {
  const invoice = view.value?.action.invoice;
  return invoice ? invoiceUrl(invoice.id) : null;
});

watchEffect(() => {
  document.title = view.value
    ? `Заявка № ${props.number} — ${view.value.process.label}`
    : `Заявка № ${props.number} — кабинет покупателя`;
});
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <DemoPanel :order-number="number" :order-version="order?.updatedAt ?? null" @changed="refresh" />

    <div class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <p class="flex items-center gap-2 text-sm font-semibold whitespace-nowrap text-slate-900">
          <span class="flex size-7 items-center justify-center rounded-lg bg-brand-600 text-white" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M2 4h12M2 8h12M2 12h7" />
            </svg>
          </span>
          Кабинет покупателя
        </p>
        <!-- На телефоне название организации есть в заголовке заявки — здесь его не дублируем. -->
        <p v-if="order" class="hidden truncate text-sm text-slate-500 sm:block">{{ order.payer.name }}</p>
      </div>
    </div>

    <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
      <!-- Заявка загружена -->
      <template v-if="order && view">
        <!-- Связь пропала, но последние данные показываем: страница не должна пустеть. -->
        <UiCallout v-if="error" class="mb-4" tone="warning" compact title="Нет связи с сервером">
          Показаны последние загруженные данные. Обновим страницу автоматически, когда связь восстановится.
        </UiCallout>

        <OrderHeader :order="order" :view="view" />

        <!--
          Телефон: одна колонка — статус, этапы, оплата, позиции, реквизиты.
          Широкий экран (от 1280 px): слева статус, этапы и позиции; справа закреплены оплата и реквизиты.
        -->
        <div class="mt-5 flex flex-col gap-4 sm:mt-6 xl:grid xl:grid-cols-[minmax(0,1fr)_21.5rem] xl:items-start xl:gap-6">
          <div class="order-1 flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-start-1 xl:gap-6">
            <StatusNow :view="view" :cancelled="order.status === 'cancelled'" :invoice-url="actionInvoiceUrl" />
            <ProcessStepper :steps="view.steps" />
          </div>

          <aside
            class="contents xl:sticky xl:top-6 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:flex xl:flex-col xl:gap-6"
            aria-label="Оплата и реквизиты"
          >
            <PaymentCard class="order-2" :order="order" :view="view" :invoice-url="invoiceUrl" />
            <PayerCard class="order-4" :payer="order.payer" />
          </aside>

          <ItemsList class="order-3 min-w-0 xl:col-start-1 xl:row-start-2" :order="order" :view="view" />
        </div>
      </template>

      <!-- Первая загрузка -->
      <div v-else-if="loading" aria-busy="true" aria-label="Загружаем заявку">
        <UiSkeleton class="h-4 w-40" />
        <UiSkeleton class="mt-3 h-9 w-64" />
        <div class="mt-6 flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_21.5rem] xl:gap-6">
          <div class="flex flex-col gap-4 xl:gap-6">
            <UiSkeleton class="h-48 rounded-2xl" />
            <UiSkeleton class="h-32 rounded-2xl" />
            <UiSkeleton class="h-96 rounded-2xl" />
          </div>
          <UiSkeleton class="h-72 rounded-2xl" />
        </div>
      </div>

      <!-- Заявки нет или сервер недоступен -->
      <UiCard v-else class="mx-auto mt-10 max-w-lg text-center">
        <template v-if="error?.isNotFound">
          <h1 class="text-xl font-semibold text-slate-900">Заявка №&nbsp;{{ number }} не найдена</h1>
          <p class="mt-2 text-sm leading-relaxed text-slate-600">
            Проверьте номер заявки в адресе страницы или откройте ссылку из письма ещё раз.
          </p>
          <UiButton class="mt-5" variant="secondary" href="/">На главную</UiButton>
        </template>
        <template v-else>
          <h1 class="text-xl font-semibold text-slate-900">Не удалось загрузить заявку</h1>
          <p class="mt-2 text-sm leading-relaxed text-slate-600">
            {{ error?.message ?? 'Попробуйте ещё раз через минуту.' }}
          </p>
          <UiButton class="mt-5" @click="refresh">Повторить</UiButton>
        </template>
      </UiCard>
    </main>

    <footer v-if="order" class="mx-auto w-full max-w-7xl px-4 pb-6 text-xs text-slate-500 sm:px-6">
      Страница обновляется автоматически. Последнее изменение заявки: {{ formatDate(order.updatedAt, 'datetime') }}.
    </footer>
  </div>
</template>
