<template>
  <div class="workorders">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>工单管理</span>
          <div class="header-actions">
            <el-button type="primary" size="small" @click="openCreateDialog">
              <el-icon><Plus /></el-icon>
              新建工单
            </el-button>
          </div>
        </div>
      </template>

      <el-row :gutter="16" class="stats-row">
        <el-col :span="4">
          <el-statistic title="待处理" :value="stats.pending">
            <template #suffix><el-tag type="info">待处理</el-tag></template>
          </el-statistic>
        </el-col>
        <el-col :span="4">
          <el-statistic title="已派发" :value="stats.assigned">
            <template #suffix><el-tag type="warning">已派发</el-tag></template>
          </el-statistic>
        </el-col>
        <el-col :span="4">
          <el-statistic title="处理中" :value="stats.inProgress">
            <template #suffix><el-tag type="primary">处理中</el-tag></template>
          </el-statistic>
        </el-col>
        <el-col :span="4">
          <el-statistic title="已完成" :value="stats.completed">
            <template #suffix><el-tag type="success">完成</el-tag></template>
          </el-statistic>
        </el-col>
        <el-col :span="4">
          <el-statistic title="已关闭" :value="stats.closed">
            <template #suffix><el-tag>关闭</el-tag></template>
          </el-statistic>
        </el-col>
        <el-col :span="4">
          <el-statistic title="紧急工单" :value="stats.critical">
            <template #suffix><el-tag type="danger">紧急</el-tag></template>
          </el-statistic>
        </el-col>
      </el-row>

      <el-divider />

      <el-form :inline="true" class="filter-form">
        <el-form-item label="状态">
          <el-select v-model="filters.status" clearable placeholder="全部" style="width: 130px" @change="fetchWorkOrders">
            <el-option label="待处理" value="pending" />
            <el-option label="已派发" value="assigned" />
            <el-option label="处理中" value="in_progress" />
            <el-option label="已完成" value="completed" />
            <el-option label="已关闭" value="closed" />
          </el-select>
        </el-form-item>
        <el-form-item label="优先级">
          <el-select v-model="filters.priority" clearable placeholder="全部" style="width: 100px" @change="fetchWorkOrders">
            <el-option label="低" value="low" />
            <el-option label="中" value="medium" />
            <el-option label="高" value="high" />
            <el-option label="紧急" value="critical" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型">
          <el-select v-model="filters.type" clearable placeholder="全部" style="width: 100px" @change="fetchWorkOrders">
            <el-option label="抢修" value="repair" />
            <el-option label="维护" value="maintenance" />
            <el-option label="巡检" value="inspection" />
            <el-option label="应急" value="emergency" />
          </el-select>
        </el-form-item>
        <el-form-item label="处理人">
          <el-input v-model="filters.assignee" clearable placeholder="请输入" style="width: 120px" @change="fetchWorkOrders" />
        </el-form-item>
        <el-form-item>
          <el-button @click="fetchWorkOrders">
            <el-icon><Search /></el-icon>
            查询
          </el-button>
        </el-form-item>
      </el-form>

      <el-table :data="workOrderList" style="width: 100%" v-loading="loading">
        <el-table-column prop="orderNo" label="工单编号" width="140" />
        <el-table-column prop="title" label="标题" min-width="180" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="80">
          <template #default="{ row }">
            <el-tag v-if="row.type === 'repair'" type="danger">抢修</el-tag>
            <el-tag v-else-if="row.type === 'maintenance'" type="primary">维护</el-tag>
            <el-tag v-else-if="row.type === 'inspection'" type="info">巡检</el-tag>
            <el-tag v-else type="warning">应急</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="priority" label="优先级" width="80">
          <template #default="{ row }">
            <el-tag :type="getPriorityType(row.priority)" size="small">
              {{ getPriorityText(row.priority) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="assignee" label="处理人" width="100" />
        <el-table-column prop="dueDate" label="截止时间" width="150">
          <template #default="{ row }">
            {{ row.dueDate ? new Date(row.dueDate).toLocaleString() : '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="150">
          <template #default="{ row }">
            {{ new Date(row.createdAt).toLocaleString() }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="viewDetail(row)">详情</el-button>
            <el-button v-if="row.status === 'pending'" type="success" link size="small" @click="openAssignDialog(row)">派发</el-button>
            <el-button v-if="row.status === 'assigned'" type="warning" link size="small" @click="startWork(row)">开始</el-button>
            <el-button v-if="row.status === 'in_progress'" type="success" link size="small" @click="openCompleteDialog(row)">完成</el-button>
            <el-button v-if="row.status === 'completed'" type="info" link size="small" @click="openCloseDialog(row)">关闭</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="fetchWorkOrders"
        @current-change="fetchWorkOrders"
        class="pagination"
      />
    </el-card>

    <el-dialog v-model="createVisible" title="新建工单" width="550px">
      <el-form :model="createForm" :rules="createRules" ref="createFormRef" label-width="100px">
        <el-form-item label="工单标题" prop="title">
          <el-input v-model="createForm.title" placeholder="请输入工单标题" />
        </el-form-item>
        <el-form-item label="工单描述" prop="description">
          <el-input type="textarea" :rows="3" v-model="createForm.description" placeholder="请输入工单描述" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="类型" prop="type">
              <el-select v-model="createForm.type" style="width: 100%">
                <el-option label="抢修" value="repair" />
                <el-option label="维护" value="maintenance" />
                <el-option label="巡检" value="inspection" />
                <el-option label="应急" value="emergency" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="优先级" prop="priority">
              <el-select v-model="createForm.priority" style="width: 100%">
                <el-option label="低" value="low" />
                <el-option label="中" value="medium" />
                <el-option label="高" value="high" />
                <el-option label="紧急" value="critical" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="处理人" prop="assignee">
              <el-input v-model="createForm.assignee" placeholder="请输入处理人" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系电话" prop="assigneePhone">
              <el-input v-model="createForm.assigneePhone" placeholder="请输入联系电话" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="截止时间" prop="dueDate">
          <el-date-picker v-model="createForm.dueDate" type="datetime" placeholder="选择截止时间" style="width: 100%" value-format="YYYY-MM-DDTHH:mm:ss" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" @click="submitCreate" :loading="submitting">创建</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="assignVisible" title="派发工单" width="450px">
      <el-form :model="assignForm" label-width="100px">
        <el-form-item label="工单编号">{{ selectedWorkOrder?.orderNo }}</el-form-item>
        <el-form-item label="工单标题">{{ selectedWorkOrder?.title }}</el-form-item>
        <el-form-item label="处理人" required>
          <el-input v-model="assignForm.assignee" placeholder="请输入处理人" />
        </el-form-item>
        <el-form-item label="联系电话">
          <el-input v-model="assignForm.assigneePhone" placeholder="请输入联系电话" />
        </el-form-item>
        <el-form-item label="截止时间">
          <el-date-picker v-model="assignForm.dueDate" type="datetime" placeholder="选择截止时间" style="width: 100%" value-format="YYYY-MM-DDTHH:mm:ss" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAssign" :loading="submitting">派发</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="completeVisible" title="完成工单" width="450px">
      <el-form :model="completeForm" label-width="100px">
        <el-form-item label="工单编号">{{ selectedWorkOrder?.orderNo }}</el-form-item>
        <el-form-item label="处理结果" required>
          <el-input type="textarea" :rows="4" v-model="completeForm.resolution" placeholder="请输入处理结果" />
        </el-form-item>
        <el-form-item label="使用材料">
          <el-input type="textarea" :rows="2" v-model="completeForm.materialsUsed" placeholder="请输入使用材料" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="工时(小时)">
              <el-input-number v-model="completeForm.laborHours" :min="0" :step="0.5" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="费用(元)">
              <el-input-number v-model="completeForm.cost" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="completeVisible = false">取消</el-button>
        <el-button type="primary" @click="submitComplete" :loading="submitting">完成</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" :title="selectedWorkOrder?.orderNo + ' - 工单详情'" width="700px">
      <div v-if="selectedWorkOrder" class="order-detail">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="工单编号">{{ selectedWorkOrder.orderNo }}</el-descriptions-item>
          <el-descriptions-item label="标题" :span="2">{{ selectedWorkOrder.title }}</el-descriptions-item>
          <el-descriptions-item label="类型">
            <el-tag v-if="selectedWorkOrder.type === 'repair'" type="danger">抢修</el-tag>
            <el-tag v-else-if="selectedWorkOrder.type === 'maintenance'" type="primary">维护</el-tag>
            <el-tag v-else-if="selectedWorkOrder.type === 'inspection'" type="info">巡检</el-tag>
            <el-tag v-else type="warning">应急</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="优先级">
            <el-tag :type="getPriorityType(selectedWorkOrder.priority)">
              {{ getPriorityText(selectedWorkOrder.priority) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="getStatusType(selectedWorkOrder.status)">
              {{ getStatusText(selectedWorkOrder.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="处理人">{{ selectedWorkOrder.assignee || '-' }}</el-descriptions-item>
          <el-descriptions-item label="联系电话">{{ selectedWorkOrder.assigneePhone || '-' }}</el-descriptions-item>
          <el-descriptions-item label="位置">{{ selectedWorkOrder.location || '-' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间" :span="2">
            {{ new Date(selectedWorkOrder.createdAt).toLocaleString() }}
          </el-descriptions-item>
          <el-descriptions-item label="截止时间">
            {{ selectedWorkOrder.dueDate ? new Date(selectedWorkOrder.dueDate).toLocaleString() : '-' }}
          </el-descriptions-item>
        </el-descriptions>

        <el-divider />

        <h4>工单描述</h4>
        <p class="desc-text">{{ selectedWorkOrder.description || '无' }}</p>

        <h4 v-if="selectedWorkOrder.resolution">处理结果</h4>
        <p v-if="selectedWorkOrder.resolution" class="desc-text">{{ selectedWorkOrder.resolution }}</p>

        <el-row v-if="selectedWorkOrder.materialsUsed || selectedWorkOrder.laborHours || selectedWorkOrder.cost" :gutter="16" class="cost-row">
          <el-col v-if="selectedWorkOrder.materialsUsed" :span="24">
            <h4>使用材料</h4>
            <p class="desc-text">{{ selectedWorkOrder.materialsUsed }}</p>
          </el-col>
          <el-col v-if="selectedWorkOrder.laborHours" :span="12">
            <h4>工时</h4>
            <p class="desc-text">{{ selectedWorkOrder.laborHours }} 小时</p>
          </el-col>
          <el-col v-if="selectedWorkOrder.cost" :span="12">
            <h4>费用</h4>
            <p class="desc-text">¥ {{ selectedWorkOrder.cost }}</p>
          </el-col>
        </el-row>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { alertApi } from '@/api'

const loading = ref(false)
const submitting = ref(false)
const workOrderList = ref([])
const createVisible = ref(false)
const assignVisible = ref(false)
const completeVisible = ref(false)
const detailVisible = ref(false)
const selectedWorkOrder = ref(null)
const createFormRef = ref(null)

const stats = reactive({
  pending: 0,
  assigned: 0,
  inProgress: 0,
  completed: 0,
  closed: 0,
  critical: 0
})

const filters = reactive({
  status: '',
  priority: '',
  type: '',
  assignee: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const createForm = reactive({
  title: '',
  description: '',
  type: 'repair',
  priority: 'medium',
  assignee: '',
  assigneePhone: '',
  dueDate: null
})

const createRules = {
  title: [{ required: true, message: '请输入工单标题', trigger: 'blur' }],
  description: [{ required: true, message: '请输入工单描述', trigger: 'blur' }],
  type: [{ required: true, message: '请选择类型', trigger: 'change' }],
  priority: [{ required: true, message: '请选择优先级', trigger: 'change' }]
}

const assignForm = reactive({
  assignee: '',
  assigneePhone: '',
  dueDate: null
})

const completeForm = reactive({
  resolution: '',
  materialsUsed: '',
  laborHours: 0,
  cost: 0
})

const getPriorityType = (priority) => {
  const types = {
    low: 'info',
    medium: 'warning',
    high: 'danger',
    critical: 'danger'
  }
  return types[priority] || 'info'
}

const getPriorityText = (priority) => {
  const texts = {
    low: '低',
    medium: '中',
    high: '高',
    critical: '紧急'
  }
  return texts[priority] || '未知'
}

const getStatusType = (status) => {
  const types = {
    pending: 'info',
    assigned: 'warning',
    in_progress: 'primary',
    completed: 'success',
    closed: 'info',
    cancelled: 'info'
  }
  return types[status] || 'info'
}

const getStatusText = (status) => {
  const texts = {
    pending: '待处理',
    assigned: '已派发',
    in_progress: '处理中',
    completed: '已完成',
    closed: '已关闭',
    cancelled: '已取消'
  }
  return texts[status] || status
}

const fetchWorkOrders = async () => {
  loading.value = true
  try {
    const res = await alertApi.getWorkOrders({
      page: pagination.page,
      pageSize: pagination.pageSize,
      status: filters.status || undefined,
      priority: filters.priority || undefined,
      type: filters.type || undefined,
      assignee: filters.assignee || undefined
    })
    workOrderList.value = res.data?.list || []
    pagination.total = res.data?.total || 0
  } catch (e) {
    console.error('获取工单列表失败:', e)
    ElMessage.error('获取工单列表失败')
  } finally {
    loading.value = false
  }
}

const fetchStats = async () => {
  try {
    const res = await alertApi.getWorkOrderStats()
    const statusStats = res.data?.statusStats || []
    const priorityStats = res.data?.priorityStats || []
    
    stats.pending = statusStats.find(s => s.status === 'pending')?.count || 0
    stats.assigned = statusStats.find(s => s.status === 'assigned')?.count || 0
    stats.inProgress = statusStats.find(s => s.status === 'in_progress')?.count || 0
    stats.completed = statusStats.find(s => s.status === 'completed')?.count || 0
    stats.closed = statusStats.find(s => s.status === 'closed')?.count || 0
    stats.critical = priorityStats.find(s => s.priority === 'critical')?.count || 0
  } catch (e) {
    console.error('获取工单统计失败:', e)
  }
}

const openCreateDialog = () => {
  Object.assign(createForm, {
    title: '',
    description: '',
    type: 'repair',
    priority: 'medium',
    assignee: '',
    assigneePhone: '',
    dueDate: null
  })
  createVisible.value = true
}

const submitCreate = async () => {
  if (!createFormRef.value) return
  await createFormRef.value.validate(async (valid) => {
    if (valid) {
      submitting.value = true
      try {
        await alertApi.createWorkOrder({
          ...createForm,
          createdBy: '系统'
        })
        ElMessage.success('工单创建成功')
        createVisible.value = false
        fetchWorkOrders()
        fetchStats()
      } catch (e) {
        console.error('创建工单失败:', e)
        ElMessage.error('创建工单失败')
      } finally {
        submitting.value = false
      }
    }
  })
}

const openAssignDialog = (row) => {
  selectedWorkOrder.value = row
  Object.assign(assignForm, {
    assignee: '',
    assigneePhone: '',
    dueDate: null
  })
  assignVisible.value = true
}

const submitAssign = async () => {
  if (!assignForm.assignee) {
    ElMessage.warning('请输入处理人')
    return
  }
  
  submitting.value = true
  try {
    await alertApi.assignWorkOrder(selectedWorkOrder.value.id, assignForm)
    ElMessage.success('工单已派发')
    assignVisible.value = false
    fetchWorkOrders()
    fetchStats()
  } catch (e) {
    console.error('派发失败:', e)
    ElMessage.error('派发失败')
  } finally {
    submitting.value = false
  }
}

const startWork = async (row) => {
  try {
    await ElMessageBox.confirm(`确定开始处理工单 "${row.orderNo}"？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await alertApi.startWorkOrder(row.id)
    ElMessage.success('工单已开始')
    fetchWorkOrders()
    fetchStats()
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error('操作失败')
    }
  }
}

const openCompleteDialog = (row) => {
  selectedWorkOrder.value = row
  Object.assign(completeForm, {
    resolution: '',
    materialsUsed: '',
    laborHours: 0,
    cost: 0
  })
  completeVisible.value = true
}

const submitComplete = async () => {
  if (!completeForm.resolution) {
    ElMessage.warning('请输入处理结果')
    return
  }
  
  submitting.value = true
  try {
    await alertApi.completeWorkOrder(selectedWorkOrder.value.id, completeForm)
    ElMessage.success('工单已完成')
    completeVisible.value = false
    fetchWorkOrders()
    fetchStats()
  } catch (e) {
    console.error('完成失败:', e)
    ElMessage.error('操作失败')
  } finally {
    submitting.value = false
  }
}

const openCloseDialog = async (row) => {
  try {
    await ElMessageBox.confirm(`确定关闭工单 "${row.orderNo}"？关闭后将自动解决关联告警。`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await alertApi.closeWorkOrder(row.id, { closedBy: '系统' })
    ElMessage.success('工单已关闭')
    fetchWorkOrders()
    fetchStats()
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error('操作失败')
    }
  }
}

const viewDetail = (row) => {
  selectedWorkOrder.value = row
  detailVisible.value = true
}

onMounted(() => {
  fetchWorkOrders()
  fetchStats()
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

.pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.order-detail h4 {
  margin: 16px 0 8px 0;
  color: #303133;
  font-size: 14px;
}

.desc-text {
  padding: 12px;
  background: #f5f7fa;
  border-radius: 4px;
  line-height: 1.6;
  color: #606266;
}

.cost-row {
  margin-top: 8px;
}
</style>
