import { createApiClient } from '@cabinet/api-client';

export const api = createApiClient(import.meta.env.VITE_API_URL ?? '');

export const CLIENT_URL = import.meta.env.VITE_CLIENT_URL ?? 'http://localhost:5173';
