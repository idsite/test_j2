/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Адрес API без `/api`. Пусто — тот же хост (прокси Vite или nginx). */
  readonly VITE_API_URL?: string;
  /** Адрес кабинета покупателя — для ссылки «Открыть кабинет». */
  readonly VITE_CLIENT_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
