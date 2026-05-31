import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('@/views/Dashboard.vue'),
    meta: { title: '监控总览' }
  },
  {
    path: '/topology',
    name: 'Topology',
    component: () => import('@/views/Topology.vue'),
    meta: { title: '管网拓扑' }
  },
  {
    path: '/realtime',
    name: 'Realtime',
    component: () => import('@/views/Realtime.vue'),
    meta: { title: '实时监测' }
  },
  {
    path: '/history',
    name: 'History',
    component: () => import('@/views/History.vue'),
    meta: { title: '历史数据' }
  },
  {
    path: '/alerts',
    name: 'Alerts',
    component: () => import('@/views/Alerts.vue'),
    meta: { title: '告警中心' }
  },
  {
    path: '/devices',
    name: 'Devices',
    component: () => import('@/views/Devices.vue'),
    meta: { title: '设备管理' }
  },
  {
    path: '/areas',
    name: 'Areas',
    component: () => import('@/views/Areas.vue'),
    meta: { title: '片区管理' }
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('@/views/Settings.vue'),
    meta: { title: '系统设置' }
  },
  {
    path: '/leak-risk',
    name: 'LeakRisk',
    component: () => import('@/views/LeakRisk.vue'),
    meta: { title: '泄漏风险' }
  },
  {
    path: '/reports',
    name: 'Reports',
    component: () => import('@/views/Reports.vue'),
    meta: { title: '报表中心' }
  },
  {
    path: '/workorders',
    name: 'WorkOrders',
    component: () => import('@/views/WorkOrders.vue'),
    meta: { title: '工单管理' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  document.title = `${to.meta.title || '供水管网监测平台'} - 市政供水管网监测平台`
  next()
})

export default router
