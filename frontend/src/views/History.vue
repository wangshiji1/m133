<template>
  <div class="history">
    <el-card>
      <template #header>
        <span>历史数据查询</span>
      </template>

      <el-form :inline="true" class="filter-form">
        <el-form-item label="设备类型">
          <el-select v-model="filters.deviceType" placeholder="请选择" style="width: 150px" @change="fetchDevices">
            <el-option label="压力传感器" value="pressure" />
            <el-option label="流量计" value="flow" />
            <el-option label="水质监测" value="quality" />
            <el-option label="液位计" value="level" />
          </el-select>
        </el-form-item>
        <el-form-item label="设备">
          <el-select v-model="filters.deviceId" placeholder="请选择" style="width: 200px">
            <el-option v-for="device in devices" :key="device.id" :label="`${device.code} - ${device.name}`" :value="device.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="时间范围">
          <el-date-picker
            v-model="filters.dateRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            style="width: 350px"
          />
        </el-form-item>
        <el-form-item label="聚合周期">
          <el-select v-model="filters.window" placeholder="请选择" style="width: 120px">
            <el-option label="1分钟" value="1m" />
            <el-option label="5分钟" value="5m" />
            <el-option label="15分钟" value="15m" />
            <el-option label="1小时" value="1h" />
            <el-option label="1天" value="1d" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="queryData">
            <el-icon><Search /></el-icon>
            查询
          </el-button>
          <el-button @click="exportData">
            <el-icon><Download /></el-icon>
            导出
          </el-button>
        </el-form-item>
      </el-form>

      <div ref="chartRef" style="height: 400px; margin-bottom: 20px"></div>

      <el-table :data="tableData" style="width: 100%" v-loading="loading">
        <el-table-column prop="time" label="时间" width="180" />
        <el-table-column prop="value" label="数值" width="120">
          <template #default="{ row }">
            {{ row.value.toFixed(2) }}
          </template>
        </el-table-column>
        <el-table-column prop="unit" label="单位" width="80" />
        <el-table-column prop="deviceCode" label="设备编号" width="120" />
      </el-table>

      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        style="margin-top: 20px; justify-content: flex-end"
        layout="total, sizes, prev, pager, next, jumper"
      />
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import { deviceApi, collectionApi } from '@/api'

const loading = ref(false)
const devices = ref([])
const tableData = ref([])
const chartRef = ref(null)
let chartInstance = null

const filters = reactive({
  deviceType: '',
  deviceId: '',
  dateRange: [],
  window: '5m'
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const fetchDevices = async () => {
  if (!filters.deviceType) {
    devices.value = []
    return
  }
  try {
    const res = await deviceApi.getDevices({ type: filters.deviceType, pageSize: 100 })
    devices.value = res.data?.list || []
  } catch (e) {
    console.error('获取设备列表失败:', e)
  }
}

const queryData = async () => {
  if (!filters.deviceType || !filters.dateRange?.length) {
    return
  }

  loading.value = true
  try {
    const selectedDevice = devices.value.find(d => d.id === filters.deviceId)
    
    const res = await collectionApi.getHistoryData({
      deviceType: filters.deviceType,
      deviceCode: selectedDevice?.code,
      start: filters.dateRange[0].toISOString(),
      end: filters.dateRange[1].toISOString(),
      window: filters.window
    })

    const data = res.data || []
    
    tableData.value = data.map(d => ({
      time: new Date(d._time).toLocaleString(),
      value: d._value,
      unit: getUnit(filters.deviceType),
      deviceCode: d.deviceCode
    }))

    pagination.total = data.length

    if (!chartInstance) {
      await nextTick()
      chartInstance = echarts.init(chartRef.value)
    }

    const xData = data.map(d => new Date(d._time).toLocaleString())
    const yData = data.map(d => d._value)

    const option = {
      tooltip: { trigger: 'axis' },
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
        { type: 'slider', start: 0, end: 100 }
      ],
      xAxis: { type: 'category', data: xData },
      yAxis: { type: 'value', name: getUnit(filters.deviceType) },
      series: [{
        name: selectedDevice?.name || '数据',
        type: 'line',
        smooth: true,
        data: yData
      }]
    }

    chartInstance.setOption(option)
  } catch (e) {
    console.error('查询历史数据失败:', e)
  } finally {
    loading.value = false
  }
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

const exportData = () => {
  const headers = ['时间', '数值', '单位', '设备编号']
  const rows = tableData.value.map(row => [row.time, row.value, row.unit, row.deviceCode])
  
  const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n')
  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `历史数据_${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
}

onMounted(() => {
  const now = new Date()
  const oneDayAgo = new Date(now.getTime() - 86400000)
  filters.dateRange = [oneDayAgo, now]
})
</script>

<style scoped>
.filter-form {
  margin-bottom: 20px;
}
</style>
