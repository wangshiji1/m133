<template>
  <div class="alerts">
    <el-card>
      <template #header>
        <div class="card-header">
        <span>告警中心</span>
        <el-button type="primary" size="small" @click="refreshAlerts">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </template>

    <el-row :gutter="20" style="margin-bottom: 20px">
      <el-col :span="6">
        <el-statistic title="活动告警" :value="alertStats.byStatus?.active || 0">
          <template #suffix>
            <el-tag type="danger">CRITICAL</el-tag>
          </template>
        </el-statistic>
      </el-col>
      <el-col :span="6">
        <el-statistic title="已确认" :value="alertStats.byStatus?.acknowledged || 0" />
      </el-col>
      <el-col :span="6">
        <el-statistic title="已解决" :value="alertStats.byStatus?.resolved || 0" />
      </el-col>
      <el-col :span="6">
        <el-statistic title="已关闭" :value="alertStats.byStatus?.closed || 0" />
      </el-col>
    </el-row>

    <el-form :inline="true" class="filter-form">
      <el-form-item label="状态">
        <el-select v-model="filters.status" placeholder="全部状态" clearable style="width: 120px">
          <el-option label="活动" value="active" />
          <el-option label="已确认" value="acknowledged" />
          <el-option label="已解决" value="resolved" />
          <el-option label="已关闭" value="closed" />
        </el-select>
      </el-form-item>
      <el-form-item label="级别">
        <el-select v-model="filters.level" placeholder="全部级别" clearable style="width: 120px">
          <el-option label="信息" value="info" />
          <el-option label="警告" value="warning" />
          <el-option label="严重" value="critical" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="fetchAlerts">查询</el-button>
      </el-form-item>
    </el-form>

    <el-table :data="alerts" style="width: 100%" v-loading="loading">
      <el-table-column prop="level" label="级别" width="100">
        <template #default="{ row }">
          <el-tag :type="getLevelType(row.level)">{{ getLevelText(row.level) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="title" label="告警标题" />
      <el-table-column prop="deviceCode" label="设备编号" width="120" />
      <el-table-column prop="currentValue" label="当前值" width="100">
        <template #default="{ row }">
          {{ row.currentValue !== null ? row.currentValue : '--' }}
        </template>
      </el-table-column>
      <el-table-column prop="threshold" label="阈值" width="100">
        <template #default="{ row }">
          {{ row.threshold !== null ? row.threshold : '--' }}
        </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" width="180">
        <template #default="{ row }">
          {{ formatDate(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="260">
        <template #default="{ row }">
          <el-button v-if="row.status === 'active'" type="primary" link size="small" @click="acknowledgeAlert(row)">确认</el-button>
          <el-button v-if="row.status === 'acknowledged'" type="success" link size="small" @click="resolveAlert(row)">解决</el-button>
          <el-button v-if="row.status !== 'closed'" type="warning" link size="small" @click="createWorkOrder(row)">派单</el-button>
          <el-button type="info" link size="small" @click="viewDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-model:current-page="pagination.page"
      v-model:page-size="pagination.pageSize"
      :total="pagination.total"
      style="margin-top: 20px; justify-content: flex-end"
      layout="total, sizes, prev, pager, next, jumper"
      @current-change="fetchAlerts"
      @size-change="fetchAlerts"
    />
  </el-card>

  <el-dialog v-model="detailVisible" :title="`告警详情" width="600px">
    <el-descriptions v-if="currentAlert" :column="2" border>
      <el-descriptions-item label="告警级别">
        <el-tag :type="getLevelType(currentAlert.level)">{{ getLevelText(currentAlert.level) }}</el-tag>
      </el-descriptions-item>
      <el-descriptions-item label="告警状态">
        <el-tag :type="getStatusType(currentAlert.status)">{{ getStatusText(currentAlert.status) }}</el-tag>
      </el-descriptions-item>
      <el-descriptions-item label="设备编号" :span="2">{{ currentAlert.deviceCode }}</el-descriptions-item>
      <el-descriptions-item label="当前值">{{ currentAlert.currentValue }}</el-descriptions-item>
      <el-descriptions-item label="阈值">{{ currentAlert.threshold }}</el-descriptions-item>
      <el-descriptions-item label="告警详情" :span="2">{{ currentAlert.message }}</el-descriptions-item>
      <el-descriptions-item label="创建时间" :span="2">{{ formatDate(currentAlert.createdAt) }}</el-descriptions-item>
      <el-descriptions-item label="触发次数" :span="2">{{ currentAlert.triggerCount }}</el-descriptions-item>
    </el-descriptions>
  </el-dialog>
</div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { alertApi } from '@/api'

const loading = ref(false)
const alerts = ref([])
const alertStats = ref({ byStatus: {} })
const detailVisible = ref(false)
const currentAlert = ref(null)

const filters = reactive({
  status: '',
  level: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const getLevelType = (level) => {
  const types = { info: 'info', warning: 'warning', critical: 'danger' }
  return types[level] || 'info'
}

const getLevelText = (level) => {
  const texts = { info: '信息', warning: '警告', critical: '严重' }
  return texts[level] || '未知'
}

const getStatusType = (status) => {
  const types = { active: 'danger', acknowledged: 'warning', resolved: 'success', closed: 'info' }
  return types[status] || 'info'
}

const getStatusText = (status) => {
  const texts = { active: '活动', acknowledged: '已确认', resolved: '已解决', closed: '已关闭' }
  return texts[status] || status
}

const formatDate = (date) => {
  if (!date) return '-'
  return new Date(date).toLocaleString()
}

const fetchStats = async () => {
  try {
    const res = await alertApi.getAlertStats()
    alertStats.value = res.data || {}
  } catch (e) {
    console.error('获取告警统计失败:', e)
  }
}

const fetchAlerts = async () => {
  loading.value = true
  try {
    const res = await alertApi.getAlerts({
      ...filters,
      page: pagination.page,
      pageSize: pagination.pageSize
    })
    alerts.value = res.data?.list || []
    pagination.total = res.data?.total || 0
  } catch (e) {
    console.error('获取告警列表失败:', e)
  } finally {
    loading.value = false
  }
}

const refreshAlerts = () => {
  fetchStats()
  fetchAlerts()
}

const acknowledgeAlert = async (alert) => {
  try {
    await alertApi.acknowledgeAlert(alert.id, { acknowledgedBy: '管理员' })
    ElMessage.success('告警已确认')
    refreshAlerts()
  } catch (e) {
    console.error('确认告警失败:', e)
  }
}

const resolveAlert = async (alert) => {
  try {
    await ElMessageBox.confirm('确认将此告警标记为已解决？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await alertApi.resolveAlert(alert.id, { resolvedBy: '管理员', resolutionNote: '已处理' })
    ElMessage.success('告警已解决')
    refreshAlerts()
  } catch (e) {
    if (e !== 'cancel') {
      console.error('解决告警失败:', e)
    }
  }
}

const viewDetail = (alert) => {
  currentAlert.value = alert
  detailVisible.value = true
}

const createWorkOrder = async (alert) => {
  try {
    await ElMessageBox.confirm(`确定为告警 "${alert.title}" 创建抢修工单？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await alertApi.createWorkOrderFromAlert({
      alertId: alert.id,
      createdBy: '系统'
    })
    ElMessage.success('工单创建成功，已跳转工单管理')
  } catch (e) {
    if (e !== 'cancel') {
      console.error('创建工单失败:', e)
      ElMessage.error('创建工单失败')
    }
  }
}

onMounted(() => {
  fetchStats()
  fetchAlerts()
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
</style>
