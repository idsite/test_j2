import { createApiClient } from '@cabinet/api-client';

export const api = createApiClient(import.meta.env.VITE_API_URL ?? '');

/** В прототипе нет авторизации: по адресу `/` открывается учебная заявка. */
export const DEFAULT_ORDER_NUMBER = import.meta.env.VITE_DEFAULT_ORDER ?? '853933';

export const ADMIN_URL = import.meta.env.VITE_ADMIN_URL ?? 'http://localhost:5174';
