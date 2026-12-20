import { createRouter, createWebHistory } from 'vue-router';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/orders' },
    { path: '/orders', name: 'orders', component: () => import('./pages/OrdersListPage.vue') },
    {
      path: '/orders/:number',
      name: 'order',
      component: () => import('./pages/OrderDetailPage.vue'),
      props: true,
    },
    { path: '/:pathMatch(.*)*', redirect: '/orders' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});
