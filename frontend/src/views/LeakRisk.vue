<template>
  <div class="leak-risk">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>管网泄漏风险研判</span>
          <div class="header-actions">
            <el-button type="primary" size="small" @click="analyzeAll" :loading="analyzing">
              <el-icon><Refresh /></el-icon>
              立即分析
            </el-button>
          </div>
        </div>
      </template>

      <el-row :gutter="16" class="stats-row">
        <el-col :span="6">
          <el-statistic title="监测片区总数" :value="riskData.length" />
        </el-col>
        <el-col :span="6">
          <el-statistic title="高风险片区" :value="highRiskCount">
            <template #suffix><el-tag type="danger">危险</el-tag></template>
          </el-statistic>
        </el-col>
        <el-col :span="6">
          <el-statistic title="中风险片区" :value="mediumRiskCount">
            <template #suffix><el-tag type="warning">预警</el-tag></template>
          </el-statistic>
        </el-col>
        <el-col :span="6">
          <el-statistic title="低风险片区" :value="lowRiskCount">
            <template #suffix><el-tag type="success">正常</el-tag></template>
          </el-statistic>
        </el-col>
      </el-row>

      <el-divider />

      <el-table :data="riskData" style="width: 100%" v-loading="loading">
        <el-table-column prop="areaName" label="片区名称" width="150" />
        <el-table-column prop="riskLevel" label="风险等级" width="120">
          <template #default="{ row }">
            <el-tag :type="getRiskType(row.riskLevel)">{{ getRiskText(row.riskLevel) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="totalScore" label="风险分值" width="100">
          <template #default="{ row }">
            <span :class="{ 'text-red-600': row.totalScore >= 50, 'text-orange-600': row.totalScore >= 25 && row.totalScore < 50 }">
              {{ row.totalScore }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="confidence" label="置信度" width="100">
          <template #default="{ row }">
            <el-progress :percentage="row.confidence" :status="row.confidence >= 70 ? 'success' : 'warning'" :stroke-width="12" />
          </template>
        </el-table-column>
        <el-table-column prop="signalCount" label="异常信号" width="100" />
        <el-table-column prop="analyzedAt" label="分析时间" width="180">
          <template #default="{ row }">
            {{ new Date(row.analyzedAt).toLocaleString() }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="showDetail(row)">详情</el-button>
            <el-button v-if="row.riskLevel === 'high' || row.riskLevel === 'critical'" type="warning" link size="small" @click="createWorkOrder(row)">派单</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="detailVisible" :title="selectedArea?.areaName + ' - 风险详情'" width="700px">
      <div v-if="selectedArea" class="risk-detail">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="风险等级">
            <el-tag :type="getRiskType(selectedArea.riskLevel)">{{ getRiskText(selectedArea.riskLevel) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="风险分值">{{ selectedArea.totalScore }}</el-descriptions-item>
          <el-descriptions-item label="置信度">{{ selectedArea.confidence }}%</el-descriptions-item>
          <el-descriptions-item label="异常信号">{{ selectedArea.signalCount }}</el-descriptions-item>
          <el-descriptions-item label="分析时间" :span="2">
            {{ new Date(selectedArea.analyzedAt).toLocaleString() }}
          </el-descriptions-item>
        </el-descriptions>

        <el-divider />

        <h4>异常信号详情</h4>
        <el-table :data="selectedArea.signals || []" style="width: 100%" size="small">
          <el-table-column prop="type" label="信号类型" width="140">
            <template #default="{ row }">
              {{ getSignalTypeText(row.type) }}
            </template>
          </el-table-column>
          <el-table-column prop="message" label="信号描述" />
          <el-table-column prop="score" label="分值" width="80" />
          <el-table-column prop="deviceCode" label="相关设备" width="160" />
        </el-table>

        <template #footer>
          <el-button @click="detailVisible = false">关闭</el-button>
          <el-button v-if="selectedArea.riskLevel === 'high' || selectedArea.riskLevel === 'critical'" type="primary" @click="createWorkOrder(selectedArea)">
            创建抢修工单
          </el-button>
        </template>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { alertApi, deviceApi } from '@/api'

const loading = ref(false)
const analyzing = ref(false)
const riskData = ref([])
const detailVisible = ref(false)
const selectedArea = ref(null)

const highRiskCount = computed(() => riskData.value.filter(r => r.riskLevel === 'high' || r.riskLevel === 'critical').length)
const mediumRiskCount = computed(() => riskData.value.filter(r => r.riskLevel === 'medium').length)
const lowRiskCount = computed(() => riskData.value.filter(r => r.riskLevel === 'low' || r.riskLevel === 'none').length)

const getRiskType = (level) => {
  const types = {
    none: 'success',
    low: 'success',
    medium: 'warning',
    high: 'danger',
    critical: 'danger'
  }
  return types[level] || 'info'
}

const getRiskText = (level) => {
  const texts = {
    none: '无风险',
    low: '低风险',
    medium: '中风险',
    high: '高风险',
    critical: '严重'
  }
  return texts[level] || '未知'
}

const getSignalTypeText = (type) => {
  const texts = {
    night_flow: '夜间流量异常',
    flow_increase: '流量持续上升',
    pressure_drop: '压力持续下降',
    correlation_anomaly: '压力流量联动异常'
  }
  return texts[type] || type
}

const fetchRiskData = async () => {
  loading.value = true
  try {
    const res = await alertApi.getLeakRiskList()
    riskData.value = res.data || []
  } catch (e) {
    console.error('获取泄漏风险数据失败:', e)
    ElMessage.error('获取泄漏风险数据失败')
  } finally {
    loading.value = false
  }
}

const analyzeAll = async () => {
  analyzing.value = true
  try {
    const res = await alertApi.triggerLeakAnalysis()
    riskData.value = res.data?.results || []
    ElMessage.success(`分析完成，发现 ${res.data?.highRisk || 0} 个高风险片区`)
  } catch (e) {
    console.error('分析失败:', e)
    ElMessage.error('分析失败')
  } finally {
    analyzing.value = false
  }
}

const showDetail = (row) => {
  selectedArea.value = row
  detailVisible.value = true
}

const createWorkOrder = async (row) => {
  try {
    await ElMessageBox.confirm(`确定为片区 "${row.areaName}" 创建抢修工单？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    const res = await alertApi.createWorkOrder({
      title: `泄漏风险处置 - ${row.areaName}`,
      description: `风险等级: ${getRiskText(row.riskLevel)}, 风险分值: ${row.totalScore}, 置信度: ${row.confidence}%\n异常信号: ${row.signals?.map(s => s.message).join('\n')}`,
      type: 'emergency',
      priority: row.riskLevel === 'critical' ? 'critical' : 'high',
      areaId: row.areaId,
      createdBy: '系统'
    })
    
    ElMessage.success('工单创建成功')
    detailVisible.value = false
  } catch (e) {
    if (e !== 'cancel') {
      console.error('创建工单失败:', e)
    }
  }
}

onMounted(() => {
  fetchRiskData()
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

.text-red-600 {
  color: #f56c6c;
  font-weight: bold;
}

.text-orange-600 {
  color: #e6a23c;
  font-weight: bold;
}

.risk-detail h4 {
  margin: 16px 0 12px 0;
  color: #303133;
}
</style>
