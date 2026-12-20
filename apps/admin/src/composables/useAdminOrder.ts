import { ApiError, type AdminOrder } from '@cabinet/api-client';
import { onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue';
import { api } from '../api';

const POLL_INTERVAL_MS = 5000;

/**
 * Заявка для сотрудника: загрузка, автообновление (её могли изменить демо-сценарием из кабинета)
 * и единая обвязка действий — блокировка кнопок на время запроса и показ причины отказа.
 */
export function useAdminOrder(number: Ref<string>) {
  const order = shallowRef<AdminOrder | null>(null);
  const loadError = shallowRef<ApiError | null>(null);
  const loading = ref(true);
  const busy = ref(false);
  const actionError = ref<string | null>(null);

  let timer: ReturnType<typeof setInterval> | undefined;
  let snapshot = '';

  function accept(next: AdminOrder): void {
    const nextSnapshot = JSON.stringify(next);
    if (nextSnapshot !== snapshot) {
      snapshot = nextSnapshot;
      order.value = next;
    }
  }

  async function refresh(): Promise<void> {
    try {
      accept(await api.admin.getOrder(number.value));
      loadError.value = null;
    } catch (cause) {
      loadError.value = cause instanceof ApiError ? cause : new ApiError(0, 'Не удалось загрузить заявку.');
    } finally {
      loading.value = false;
    }
  }

  /** Выполняет действие сотрудника. Возвращает true при успехе; при отказе показывает причину. */
  async function run(change: () => Promise<AdminOrder>): Promise<boolean> {
    if (busy.value) return false;
    busy.value = true;
    actionError.value = null;
    try {
      accept(await change());
      return true;
    } catch (cause) {
      actionError.value = cause instanceof ApiError ? cause.message : 'Не удалось выполнить действие.';
      // Отказ обычно значит, что заявка изменилась, — показываем её актуальное состояние.
      await refresh();
      return false;
    } finally {
      busy.value = false;
    }
  }

  const refreshIfIdle = (): void => {
    if (!document.hidden && !busy.value) void refresh();
  };

  watch(
    number,
    () => {
      order.value = null;
      snapshot = '';
      loading.value = true;
      void refresh();
    },
    { immediate: true },
  );

  onMounted(() => {
    timer = setInterval(refreshIfIdle, POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', refreshIfIdle);
  });

  onBeforeUnmount(() => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', refreshIfIdle);
  });

  return { order, loadError, loading, busy, actionError, refresh, run };
}
