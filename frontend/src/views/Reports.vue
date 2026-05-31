<template>
  <div class="reports">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>报表中心</span>
          <div class="header-actions">
            <el-button size="small" @click="generateDaily">
              <el-icon><Calendar /></el-icon>
              生成日报
            </el-button>
            <el-button size="small" @click="generateMonthly">
              <el-icon><Date /></el-icon>
              生成月报
            </el-button>
            <el-button type="primary" size="small" @click="openGenerateDialog">
              <el-icon><Plus /></el-icon>
              自定义报表
            </el-button>
          </div>
        </div>
      </template>

      <el-row :gutter="16" class="stats-row">
        <el-col :span="6">
          <el-statistic title="日报数量" :value="dailyCount" />
        </el-col>
        <el-col :span="6">
          <el-statistic title="月报数量" :value="monthlyCount" />
        </el-col>
        <el-col :span="6">
          <el-statistic title="本月生成" :value="thisMonthCount" />
        </el-col>
        <el-col :span="6">
          <el-statistic title="生成中" :value="generatingCount">
            <template #suffix><el-tag type="warning">进行中</el-tag></template>
          </el-statistic>
        </el-col>
      </el-row>

      <el-divider />

      <el-form :inline="true" class="filter-form">
        <el-form-item label="报表类型">
          <el-select v-model="filters.reportType" clearable placeholder="全部" style="width: 120px" @change="fetchReports">
            <el-option label="日报" value="daily" />
            <el-option label="月报" value="monthly" />
            <el-option label="自定义" value="custom" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" clearable placeholder="全部" style="width: 120px" @change="fetchReports">
            <el-option label="已完成" value="completed" />
            <el-option label="生成中" value="generating" />
            <el-option label="失败" value="failed" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button @click="fetchReports">
            <el-icon><Search /></el-icon>
            查询
          </el-button>
        </el-form-item>
      </el-form>

      <el-table :data="reportList" style="width: 100%" v-loading="loading">
        <el-table-column prop="title" label="报表标题" min-width="200" show-overflow-tooltip />
        <el-table-column prop="reportType" label="类型" width="100">
          <template #default="{ row }">
            <el-tag v-if="row.reportType === 'daily'" type="success">日报</el-tag>
            <el-tag v-else-if="row.reportType === 'monthly'" type="primary">月报</el-tag>
            <el-tag v-else type="info">自定义</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="统计周期" width="280">
          <template #default="{ row }">
            <div class="period-text">
              {{ new Date(row.periodStart).toLocaleDateString() }}
              <el-icon><ArrowRight /></el-icon>
              {{ new Date(row.periodEnd).toLocaleDateString() }}
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="fileSize" label="大小" width="100">
          <template #default="{ row }">
            {{ row.fileSize ? (row.fileSize / 1024).toFixed(1) + ' KB' : '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="generatedAt" label="生成时间" width="160">
          <template #default="{ row }">
            {{ row.generatedAt ? new Date(row.generatedAt).toLocaleString() : '-' }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="viewDetail(row)" :disabled="row.status !== 'completed'">查看</el-button>
            <el-button type="success" link size="small" @click="downloadReport(row)" :disabled="row.status !== 'completed'">下载</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="fetchReports"
        @current-change="fetchReports"
        class="pagination"
      />
    </el-card>

    <el-dialog v-model="generateVisible" title="生成自定义报表" width="500px">
      <el-form :model="generateForm" label-width="100px">
        <el-form-item label="报表标题" required>
          <el-input v-model="generateForm.title" placeholder="请输入报表标题" />
        </el-form-item>
        <el-form-item label="统计周期" required>
          <el-date-picker
            v-model="generateForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
        </el-form-item>
        <el-form-item label="报表格式">
          <el-select v-model="generateForm.format" style="width: 100%">
            <el-option label="JSON 数据" value="json" />
            <el-option label="CSV 文件" value="csv" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="generateVisible = false">取消</el-button>
        <el-button type="primary" @click="submitGenerate" :loading="submitting">生成</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" :title="selectedReport?.title" width="900px">
      <div v-if="selectedReport && reportDetail" class="report-detail">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="报表类型">
            <el-tag :type="selectedReport.reportType === 'daily' ? 'success' : selectedReport.reportType === 'monthly' ? 'primary' : 'info'">
              {{ selectedReport.reportType === 'daily' ? '日报' : selectedReport.reportType === 'monthly' ? '月报' : '自定义' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="getStatusType(selectedReport.status)">{{ getStatusText(selectedReport.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="生成时间">
            {{ selectedReport.generatedAt ? new Date(selectedReport.generatedAt).toLocaleString() : '-' }}
          </el-descriptions-item>
        </el-descriptions>

        <el-divider />

        <h4>运行概要</h4>
        <el-row :gutter="16">
          <el-col :span="6">
            <el-card class="summary-card">
              <div class="summary-title">压力 (MPa)</div>
              <div class="summary-value">{{ reportDetail.summary?.pressure?.avg?.toFixed(3) || '-' }}</div>
              <div class="summary-range">
                <span>最小: {{ reportDetail.summary?.pressure?.min?.toFixed(3) || '-' }}</span>
                <span>最大: {{ reportDetail.summary?.pressure?.max?.toFixed(3) || '-' }}</span>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="summary-card">
              <div class="summary-title">流量 (m³/h)</div>
              <div class="summary-value">{{ reportDetail.summary?.flow?.avg?.toFixed(2) || '-' }}</div>
              <div class="summary-range">
                <span>最小: {{ reportDetail.summary?.flow?.min?.toFixed(2) || '-' }}</span>
                <span>最大: {{ reportDetail.summary?.flow?.max?.toFixed(2) || '-' }}</span>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="summary-card">
              <div class="summary-title">水质 (NTU)</div>
              <div class="summary-value">{{ reportDetail.summary?.quality?.avg?.toFixed(3) || '-' }}</div>
              <div class="summary-range">
                <span>最小: {{ reportDetail.summary?.quality?.min?.toFixed(3) || '-' }}</span>
                <span>最大: {{ reportDetail.summary?.quality?.max?.toFixed(3) || '-' }}</span>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="summary-card">
              <div class="summary-title">液位 (%)</div>
              <div class="summary-value">{{ reportDetail.summary?.level?.avg?.toFixed(1) || '-' }}</div>
              <div class="summary-range">
                <span>最小: {{ reportDetail.summary?.level?.min?.toFixed(1) || '-' }}</span>
                <span>最大: {{ reportDetail.summary?.level?.max?.toFixed(1) || '-' }}</span>
              </div>
            </el-card>
          </el-col>
        </el-row>

        <el-divider />

        <h4>告警统计</h4>
        <el-table :data="reportDetail.alertStatistics || []" size="small">
          <el-table-column prop="level" label="级别" width="100">
            <template #default="{ row }">
              <el-tag :type="row.level === 'critical' ? 'danger' : row.level === 'warning' ? 'warning' : 'info'">
                {{ row.level === 'critical' ? '严重' : row.level === 'warning' ? '警告' : '信息' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="alertType" label="告警类型" width="150" />
          <el-table-column prop="count" label="总数" width="80" />
          <el-table-column prop="activecount" label="活跃数" width="80" />
        </el-table>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button type="primary" @click="downloadReport(selectedReport)">下载报表</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { alertApi } from '@/api'

const loading = ref(false)
const submitting = ref(false)
const reportList = ref([])
const generateVisible = ref(false)
const detailVisible = ref(false)
const selectedReport = ref(null)
const reportDetail = ref(null)

const filters = reactive({
  reportType: '',
  status: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const generateForm = reactive({
  title: '',
  dateRange: [],
  format: 'json'
})

const dailyCount = computed(() => reportList.value.filter(r => r.reportType === 'daily').length)
const monthlyCount = computed(() => reportList.value.filter(r => r.reportType === 'monthly').length)
const thisMonthCount = computed(() => {
  const now = new Date()
  return reportList.value.filter(r => {
    const d = new Date(r.createdAt)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length
})
const generatingCount = computed(() => reportList.value.filter(r => r.status === 'generating' || r.status === 'pending').length)

const getStatusType = (status) => {
  const types = {
    pending: 'info',
    generating: 'warning',
    completed: 'success',
    failed: 'danger'
  }
  return types[status] || 'info'
}

const getStatusText = (status) => {
  const texts = {
    pending: '等待中',
    generating: '生成中',
    completed: '已完成',
    failed: '失败'
  }
  return texts[status] || status
}

const fetchReports = async () => {
  loading.value = true
  try {
    const res = await alertApi.getReports({
      page: pagination.page,
      pageSize: pagination.pageSize,
      reportType: filters.reportType || undefined,
      status: filters.status || undefined
    })
    reportList.value = res.data?.list || []
    pagination.total = res.data?.total || 0
  } catch (e) {
    console.error('获取报表列表失败:', e)
    ElMessage.error('获取报表列表失败')
  } finally {
    loading.value = false
  }
}

const openGenerateDialog = () => {
  generateForm.title = ''
  generateForm.dateRange = []
  generateForm.format = 'json'
  generateVisible.value = true
}

const submitGenerate = async () => {
  if (!generateForm.title || !generateForm.dateRange?.length) {
    ElMessage.warning('请填写完整信息')
    return
  }
  
  submitting.value = true
  try {
    await alertApi.generateReport({
      reportType: 'custom',
      title: generateForm.title,
      periodStart: generateForm.dateRange[0],
      periodEnd: generateForm.dateRange[1],
      format: generateForm.format
    })
    ElMessage.success('报表生成任务已提交')
    generateVisible.value = false
    fetchReports()
  } catch (e) {
    console.error('生成报表失败:', e)
    ElMessage.error('生成报表失败')
  } finally {
    submitting.value = false
  }
}

const generateDaily = async () => {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  yesterday.setHours(0, 0, 0, 0)
  
  const endOfDay = new Date(yesterday)
  endOfDay.setHours(23, 59, 59, 999)
  
  try {
    await alertApi.generateReport({
      reportType: 'daily',
      title: `管网运行日报 - ${yesterday.toISOString().slice(0, 10)}`,
      periodStart: yesterday.toISOString(),
      periodEnd: endOfDay.toISOString(),
      format: 'csv'
    })
    ElMessage.success('日报生成任务已提交')
    fetchReports()
  } catch (e) {
    ElMessage.error('生成日报失败')
  }
}

const generateMonthly = async () => {
  const now = new Date()
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
  
  try {
    await alertApi.generateReport({
      reportType: 'monthly',
      title: `管网运行月报 - ${lastMonth.getFullYear()}年${lastMonth.getMonth() + 1}月`,
      periodStart: lastMonth.toISOString(),
      periodEnd: lastMonthEnd.toISOString(),
      format: 'csv'
    })
    ElMessage.success('月报生成任务已提交')
    fetchReports()
  } catch (e) {
    ElMessage.error('生成月报失败')
  }
}

const viewDetail = async (row) => {
  try {
    const res = await alertApi.getReport(row.id)
    selectedReport.value = row
    reportDetail.value = res.data?.data || {}
    detailVisible.value = true
  } catch (e) {
    console.error('获取报表详情失败:', e)
  }
}

const downloadReport = async (row) => {
  try {
    const res = await alertApi.downloadReport(row.id)
    const blob = new Blob([res.data], { type: res.headers['content-type'] })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${row.title}.${row.format === 'csv' ? 'csv' : 'json'}`
    a.click()
    window.URL.revokeObjectURL(url)
    ElMessage.success('下载成功')
  } catch (e) {
    console.error('下载失败:', e)
    ElMessage.error('下载失败')
  }
}

onMounted(() => {
  fetchReports()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stats-row {
  margin-bottom: 16px;
}

.filter-form {
  margin-bottom: 16px;
}

.period-text {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
}

.pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.report-detail h4 {
  margin: 16px 0 12px 0;
  color: #303133;
}

.summary-card {
  text-align: center;
  border: 1px solid #ebeef5;
}

.summary-title {
  font-size: 13px;
  color: #909399;
  margin-bottom: 8px;
}

.summary-value {
  font-size: 24px;
  font-weight: bold;
  color: #303133;
  margin-bottom: 6px;
}

.summary-range {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #909399;
}
</style>
