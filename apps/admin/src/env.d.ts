/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Адрес API без `/api`. Пусто — тот же хост (прокси Vite или nginx). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Настройки, которые меняются без пересборки: их задаёт `/config.js`. */
interface Window {
  __APP_CONFIG__?: {
    /** Адрес кабинета покупателя — для ссылки из карточки заявки. */
    clientUrl?: string;
  };
}
