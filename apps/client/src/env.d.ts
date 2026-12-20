/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Адрес API без `/api`. Пусто — тот же хост (прокси Vite или nginx). */
  readonly VITE_API_URL?: string;
  /** Заявка, которая открывается по адресу `/`. */
  readonly VITE_DEFAULT_ORDER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Настройки, которые меняются без пересборки: их задаёт `/config.js`. */
interface Window {
  __APP_CONFIG__?: {
    /** Адрес админки — для ссылки в демо-панели. */
    adminUrl?: string;
  };
}
