import { ApiError, type Order } from '@cabinet/api-client';
import { onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue';
import { api } from '../../api';

/** Как часто кабинет сверяется с сервером, пока вкладка открыта. */
const POLL_INTERVAL_MS = 5000;

/**
 * Заявка с автообновлением: изменения из админки появляются в кабинете без перезагрузки.
 * Опрос идёт только в видимой вкладке; при возврате на вкладку данные обновляются сразу.
 */
export function useOrder(number: Ref<string>) {
  const order = shallowRef<Order | null>(null);
  const error = shallowRef<ApiError | null>(null);
  const loading = ref(true);

  let timer: ReturnType<typeof setInterval> | undefined;
  let lastRequest = 0;
  let snapshot = '';

  async function refresh(): Promise<void> {
    const request = ++lastRequest;
    try {
      const next = await api.getOrder(number.value);
      if (request !== lastRequest) return; // пришёл ответ на устаревший запрос

      // Перерисовываем страницу, только если данные действительно изменились.
      const nextSnapshot = JSON.stringify(next);
      if (nextSnapshot !== snapshot) {
        snapshot = nextSnapshot;
        order.value = next;
      }
      error.value = null;
    } catch (cause) {
      if (request !== lastRequest) return;
      error.value = cause instanceof ApiError ? cause : new ApiError(0, 'Не удалось загрузить заявку.');
      if (error.value.isNotFound) {
        order.value = null;
        snapshot = '';
      }
      // При сбое связи оставляем последние загруженные данные: страница не должна пустеть.
    } finally {
      if (request === lastRequest) loading.value = false;
    }
  }

  const refreshIfVisible = (): void => {
    if (!document.hidden) void refresh();
  };

  watch(
    number,
    () => {
      order.value = null;
      error.value = null;
      snapshot = '';
      loading.value = true;
      void refresh();
    },
    { immediate: true },
  );

  onMounted(() => {
    timer = setInterval(refreshIfVisible, POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', refreshIfVisible);
  });

  onBeforeUnmount(() => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', refreshIfVisible);
  });

  return { order, error, loading, refresh };
}
