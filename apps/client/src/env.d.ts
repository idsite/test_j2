/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Адрес API без `/api`. Пусто — тот же хост (прокси Vite или nginx). */
  readonly VITE_API_URL?: string;
  /** Заявка, которая открывается по адресу `/`. */
  readonly VITE_DEFAULT_ORDER?: string;
  /** Ссылка на админку для демо-панели. */
  readonly VITE_ADMIN_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
