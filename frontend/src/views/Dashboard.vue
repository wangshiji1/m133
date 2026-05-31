<template>
  <div class="dashboard">
    <el-row :gutter="20">
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%">
            <el-icon :size="30"><Tools /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ deviceStats.total || 0 }}</div>
            <div class="stat-label">设备总数</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%">
              <el-icon :size="30"><CircleCheck /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ onlineCount }}</div>
              <div class="stat-label">在线设备</div>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%">
            <el-icon :size="30"><Warning /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value" :class="{ 'text-danger': alertStats.byStatus?.active > 0 }">{{ alertStats.byStatus?.active || 0 }}</div>
            <div class="stat-label">活动告警</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%">
            <el-icon :size="30"><OfficeBuilding /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ areaCount }}</div>
            <div class="stat-label">监测片区</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="12">
        <el-card>
        <template #header>
          <span>实时数据概览</span>
        </template>
        <div ref="realtimeChart" style="height: 300px"></div>
      </el-card>
    </el-col>
    <el-col :span="12">
      <el-card>
        <template #header>
          <span>设备状态分布</span>
        </template>
        <div ref="deviceChart" style="height: 300px"></div>
      </el-card>
    </el-col>
  </el-row>

  <el-row :gutter="20" style="margin-top: 20px">
    <el-col :span="12">
      <el-card>
        <template #header>
          <span>最新告警</span>
          <el-button type="primary" link size="small" @click="$router.push('/alerts')">查看全部</el-button>
        </template>
        <el-table :data="latestAlerts" style="width: 100%">
          <el-table-column prop="level" label="级别" width="80">
            <template #default="{ row }">
              <el-tag :type="getLevelType(row.level)">{{ getLevelText(row.level) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="title" label="告警内容" />
          <el-table-column prop="deviceCode" label="设备编号" width="120" />
          <el-table-column prop="createdAt" label="时间" width="180">
            <template #default="{ row }">
              {{ formatDate(row.createdAt) }}
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </el-col>
    <el-col :span="12">
      <el-card>
        <template #header>
          <span>分区数据统计</span>
        </template>
        <el-table :data="areaStats" style="width: 100%">
          <el-table-column prop="name" label="片区名称" />
          <el-table-column prop="deviceCount" label="设备数" width="80" align="center" />
          <el-table-column prop="onlineDeviceCount" label="在线数" width="80" align="center" />
          <el-table-column label="在线率" width="100" align="center">
            <template #default="{ row }">
              {{ row.deviceCount > 0 ? ((row.onlineDeviceCount / row.deviceCount) * 100).toFixed(1) : 0 }}%
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </el-col>
  </el-row>
</div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import { deviceApi, alertApi, collectionApi } from '@/api'

const deviceStats = ref({ total: 0, byStatus: [] })
const alertStats = ref({ byStatus: {} })
const areaStats = ref([])
const latestAlerts = ref([])
const areaCount = ref(0)
const onlineCount = ref(0)

const realtimeChart = ref(null)
const deviceChart = ref(null)

let realtimeChartInstance = ref(null)
let deviceChartInstance = ref(null)

const getLevelType = (level) => {
  const types = { info: 'info', warning: 'warning', critical: 'danger' }
  return types[level] || 'info'
}

const getLevelText = (level) => {
  const texts = { info: '信息', warning: '警告', critical: '严重' }
  return texts[level] || '未知'
}

const formatDate = (date) => {
  if (!date) return '-'
  return new Date(date).toLocaleString()
}

const initRealtimeChart = () => {
  if (!realtimeChart.value) {
    realtimeChartInstance.value = echarts.init(realtimeChart.value)
    const option = {
      tooltip: { trigger: 'axis' },
      legend: { data: ['压力', '流量', '液位'] },
      xAxis: { type: 'category', data: [] },
      yAxis: { type: 'value' },
      series: [
        { name: '压力', type: 'line', data: [] },
        { name: '流量', type: 'line', data: [] },
        { name: '液位', type: 'line', data: [] }
      ]
    }
    realtimeChartInstance.value.setOption(option)
  }
}

const initDeviceChart = () => {
  if (!deviceChart.value) {
    deviceChartInstance.value = echarts.init(deviceChart.value)
    const option = {
      tooltip: { trigger: 'item' },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        data: [
          { value: 0, name: '在线' },
          { value: 0, name: '离线' },
          { value: 0, name: '故障' }
        ]
      }]
    }
    deviceChartInstance.value.setOption(option)
  }
}

const fetchData = async () => {
  try {
    const [deviceRes = await deviceApi.getDeviceStats()
    deviceStats.value = deviceRes.data || {}
    
    const statusMap = {}
    deviceRes.data?.byStatus?.forEach(item => {
      statusMap[item.status] = item.count
    })
    onlineCount.value = statusMap.online || 0
    
    if (deviceChartInstance.value) {
      deviceChartInstance.value.setOption({
        series: [{
          data: [
            { value: statusMap.online || 0, name: '在线', itemStyle: { color: '#67C23A' } },
            { value: statusMap.offline || 0, name: '离线', itemStyle: { color: '#909399' } },
            { value: statusMap.fault || 0, name: '故障', itemStyle: { color: '#F56C6C' } }
          ]
        }]
      })
    }
  } catch (e) {
    console.error('获取设备统计失败:', e)
  }

  try {
    const alertRes = await alertApi.getAlertStats()
    alertStats.value = alertRes.data || {}
  } catch (e) {
    console.error('获取告警统计失败:', e)
  }

  try {
    const areaRes = await deviceApi.getAreaStats()
    areaStats.value = areaRes.data || []
    areaCount.value = areaRes.data?.length || 0
  } catch (e) {
    console.error('获取片区统计失败:', e)
  }

  try {
    const alertsRes = await alertApi.getAlerts({ pageSize: 5, status: 'active' })
    latestAlerts.value = alertsRes.data?.list || []
  } catch (e) {
    console.error('获取最新告警失败:', e)
  }
}

onMounted(async () => {
  await nextTick()
  initRealtimeChart()
  initDeviceChart()
  fetchData()
})
</script>

<style scoped>
.stat-card {
  margin-bottom: 20px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 20px;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #303133;
}

.stat-label {
  font-size: 14px;
  color: #909399;
  margin-top: 4px;
}

.text-danger {
  color: #f56c6c;
}
</style>
