<template>
  <el-container class="app-container">
    <el-aside width="220px" class="sidebar">
      <div class="logo">
      <el-icon><Watermelon /></el-icon>
      <span>供水管网监测</span>
    </div>
    <el-menu
      :default-active="activeMenu"
      router
      class="sidebar-menu"
      background-color="#001529"
      text-color="#fff"
      active-text-color="#409eff"
    >
      <el-menu-item index="/dashboard">
        <el-icon><DataLine /></el-icon>
        <span>监控总览</span>
      </el-menu-item>
      <el-menu-item index="/topology">
        <el-icon><Share /></el-icon>
        <span>管网拓扑</span>
      </el-menu-item>
      <el-menu-item index="/realtime">
        <el-icon><Monitor /></el-icon>
        <span>实时监测</span>
      </el-menu-item>
      <el-menu-item index="/history">
        <el-icon><TrendCharts /></el-icon>
        <span>历史数据</span>
      </el-menu-item>
      <el-menu-item index="/alerts">
        <el-icon><Warning /></el-icon>
        <span>告警中心</span>
        <el-badge :value="alertCount" class="menu-badge" :hidden="alertCount === 0" />
      </el-menu-item>
      <el-menu-item index="/devices">
        <el-icon><Tools /></el-icon>
        <span>设备管理</span>
      </el-menu-item>
      <el-menu-item index="/areas">
        <el-icon><OfficeBuilding /></el-icon>
        <span>片区管理</span>
      </el-menu-item>
      <el-sub-menu index="/analysis">
        <template #title>
          <el-icon><DataAnalysis /></el-icon>
          <span>数据分析</span>
        </template>
        <el-menu-item index="/leak-risk">
          <el-icon><Warning /></el-icon>
          <span>泄漏风险</span>
        </el-menu-item>
        <el-menu-item index="/reports">
          <el-icon><Document /></el-icon>
          <span>报表中心</span>
        </el-menu-item>
      </el-sub-menu>
      <el-menu-item index="/workorders">
        <el-icon><Tickets /></el-icon>
        <span>工单管理</span>
        <el-badge :value="workOrderCount" class="menu-badge" :hidden="workOrderCount === 0" />
      </el-menu-item>
      <el-menu-item index="/settings">
        <el-icon><Setting /></el-icon>
        <span>系统设置</span>
      </el-menu-item>
    </el-menu>
  </el-aside>
  <el-container>
    <el-header class="header">
      <div class="header-left">
        <span class="system-title">市政供水管网监测平台</span>
      </div>
      <div class="header-right">
        <el-badge :value="alertCount" class="header-badge" type="danger">
          <el-button type="primary" link @click="$router.push('/alerts')">
            <el-icon><Bell /></el-icon>
            告警通知
          </el-button>
        </el-badge>
        <el-dropdown>
          <span class="user-info">
            <el-avatar :size="32" icon="UserFilled" />
            <span>管理员</span>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item>个人中心</el-dropdown-item>
              <el-dropdown-item>退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </el-header>
    <el-main class="main-content">
      <router-view />
    </el-main>
  </el-container>
</el-container>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { alertApi } from '@/api'

const route = useRoute()
const alertCount = ref(0)
const workOrderCount = ref(0)

const activeMenu = computed(() => route.path)

const fetchAlertCount = async () => {
  try {
    const res = await alertApi.getAlertStats()
    alertCount.value = res.data?.byStatus?.active || 0
  } catch (e) {
    console.error('获取告警数量失败:', e)
  }
}

const fetchWorkOrderCount = async () => {
  try {
    const res = await alertApi.getWorkOrderStats()
    const pending = res.data?.statusStats?.find(s => s.status === 'pending')?.count || 0
    const inProgress = res.data?.statusStats?.find(s => s.status === 'in_progress')?.count || 0
    workOrderCount.value = pending + inProgress
  } catch (e) {
    console.error('获取工单数量失败:', e)
  }
}

onMounted(() => {
  fetchAlertCount()
  fetchWorkOrderCount()
  setInterval(fetchAlertCount, 30000)
  setInterval(fetchWorkOrderCount, 60000)
})
</script>

<style scoped>
.app-container {
  height: 100vh;
}

.sidebar {
  background-color: #001529;
  overflow: hidden;
}

.logo {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 18px;
  font-weight: bold;
  gap: 8px;
  border-bottom: 1px solid #1f2d3d;
}

.sidebar-menu {
  border-right: none;
}

.menu-badge {
  margin-left: 8px;
}

.header {
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  border-bottom: 1px solid #e6e6e6;
}

.system-title {
  font-size: 20px;
  font-weight: bold;
  color: #303133;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 20px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.main-content {
  background-color: #f0f2f5;
  padding: 20px;
  overflow-y: auto;
}
</style>
