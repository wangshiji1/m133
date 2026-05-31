<template>
  <div class="realtime">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>实时监测</span>
          <el-button type="primary" size="small" @click="refreshData">
            <el-icon><Refresh /></el-icon>
            刷新
          </el-button>
        </div>
      </template>

      <el-form :inline="true" class="filter-form">
        <el-form-item label="片区">
          <el-select v-model="filters.areaId" placeholder="全部片区" clearable style="width: 150px">
            <el-option v-for="area in areas" :key="area.id" :label="area.name" :value="area.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="设备类型">
          <el-select v-model="filters.deviceType" placeholder="全部类型" clearable style="width: 150px">
            <el-option label="压力传感器" value="pressure" />
            <el-option label="流量计" value="flow" />
            <el-option label="水质监测" value="quality" />
            <el-option label="液位计" value="level" />
          </el-select>
        </el-form-item>
      </el-form>

      <el-row :gutter="20">
        <el-col :span="24">
          <el-table :data="deviceData" style="width: 100%" v-loading="loading">
            <el-table-column prop="deviceCode" label="设备编号" width="120" />
            <el-table-column prop="name" label="设备名称" width="150" />
            <el-table-column prop="type" label="类型" width="100">
              <template #default="{ row }">
                {{ getTypeText(row.type) }}
              </template>
            </el-table-column>
            <el-table-column prop="currentValue" label="当前值" width="120">
              <template #default="{ row }">
                <span :class="{ 'text-danger': row.isAlert }">
                  {{ row.currentValue !== undefined ? row.currentValue.toFixed(2) : '--' }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="unit" label="单位" width="80">
              <template #default="{ row }">
                {{ getUnit(row.type) }}
              </template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="row.status === 'online' ? 'success' : 'info'">
                  {{ row.status === 'online' ? '在线' : '离线' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="timestamp" label="更新时间" width="180">
              <template #default="{ row }">
                {{ row.timestamp ? new Date(row.timestamp).toLocaleString() : '--' }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="120">
              <template #default="{ row }">
                <el-button type="primary" link size="small" @click="viewChart(row)">查看曲线</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-col>
      </el-row>
    </el-card>

    <el-card style="margin-top: 20px" v-if="selectedDevice">
      <template #header>
        <span>{{ selectedDevice.name }} - 实时曲线</span>
      </template>
      <div ref="chartRef" style="height: 400px"></div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, nextTick, watch } from 'vue'
import * as echarts from 'echarts'
import { deviceApi, collectionApi } from '@/api'

const loading = ref(false)
const areas = ref([])
const deviceData = ref([])
const selectedDevice = ref(null)
const chartRef = ref(null)
let chartInstance = null

const filters = reactive({
  areaId: '',
  deviceType: ''
})

const getTypeText = (type) => {
  const texts = {
    pressure: '压力',
    flow: '流量',
    quality: '水质',
    level: '液位'
  }
  return texts[type] || type
}

const getUnit = (type) => {
  const units = {
    pressure: 'MPa',
    flow: 'm³/h',
    quality: 'NTU',
    level: '%'
  }
  return units[type] || ''
}

const fetchAreas = async () => {
  try {
    const res = await deviceApi.getAreas()
    areas.value = res.data || []
  } catch (e) {
    console.error('获取片区列表失败:', e)
  }
}

const fetchDeviceData = async () => {
  loading.value = true
  try {
    const [devicesRes, dataRes] = await Promise.all([
      deviceApi.getDevices({ type: filters.deviceType, areaId: filters.areaId }),
      collectionApi.getRealtimeDashboard()
    ])
    
    const devices = devicesRes.data?.list || []
    const realtimeData = dataRes.data || {}
    
    deviceData.value = devices.map(device => {
      const typeData = realtimeData[device.type] || []
      const deviceRealtime = typeData.find(d => d.deviceCode === device.code)
      
      return {
        ...device,
        currentValue: deviceRealtime?._value,
        timestamp: deviceRealtime?._time,
        isAlert: false
      }
    })
  } catch (e) {
    console.error('获取设备数据失败:', e)
  } finally {
    loading.value = false
  }
}

const refreshData = () => {
  fetchDeviceData()
}

const viewChart = async (device) => {
  selectedDevice.value = device
  
  await nextTick()
  
  if (!chartInstance) {
    chartInstance = echarts.init(chartRef.value)
  }
  
  const now = new Date()
  const oneHourAgo = new Date(now.getTime() - 3600000)
  
  try {
    const res = await collectionApi.getHistoryData({
      deviceType: device.type,
      deviceCode: device.code,
      start: oneHourAgo.toISOString(),
      end: now.toISOString(),
      window: '1m'
    })
    
    const data = res.data || []
    const xData = data.map(d => new Date(d._time).toLocaleTimeString())
    const yData = data.map(d => d._value)
    
    const option = {
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: xData },
      yAxis: { type: 'value', name: getUnit(device.type) },
      series: [{
        name: device.name,
        type: 'line',
        smooth: true,
        data: yData,
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(64, 158, 255, 0.3)' },
            { offset: 1, color: 'rgba(64, 158, 255, 0.05)' }
          ])
        }
      }]
    }
    
    chartInstance.setOption(option)
  } catch (e) {
    console.error('获取历史数据失败:', e)
  }
}

watch(filters, () => {
  fetchDeviceData()
})

onMounted(async () => {
  await fetchAreas()
  await fetchDeviceData()
  
  setInterval(fetchDeviceData, 30000)
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.filter-form {
  margin-bottom: 20px;
}

.text-danger {
  color: #f56c6c;
  font-weight: bold;
}
</style>
