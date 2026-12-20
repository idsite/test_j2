import { createApiClient } from '@cabinet/api-client';

export const api = createApiClient(import.meta.env.VITE_API_URL ?? '');

/** Адрес кабинета из `/config.js`; слеш в конце убираем, чтобы ссылки собирались одинаково. */
export const CLIENT_URL = (window.__APP_CONFIG__?.clientUrl ?? '').replace(/\/+$/, '');
