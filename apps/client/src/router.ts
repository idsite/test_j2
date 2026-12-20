import { createRouter, createWebHistory } from 'vue-router';
import { DEFAULT_ORDER_NUMBER } from './api';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: `/orders/${DEFAULT_ORDER_NUMBER}` },
    {
      path: '/orders/:number',
      name: 'order',
      component: () => import('./pages/OrderPage.vue'),
      props: true,
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});
