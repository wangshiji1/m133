<template>
  <div class="devices">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>设备管理</span>
          <el-button type="primary" size="small" @click="openAddDialog">
            <el-icon><Plus /></el-icon>
            添加设备
          </el-button>
        </div>
      </template>

      <el-form :inline="true" class="filter-form">
        <el-form-item label="设备类型">
          <el-select v-model="filters.type" placeholder="全部类型" clearable style="width: 150px">
            <el-option label="压力传感器" value="pressure" />
            <el-option label="流量计" value="flow" />
            <el-option label="水质监测" value="quality" />
            <el-option label="液位计" value="level" />
            <el-option label="阀门" value="valve" />
          </el-select>
        </el-form-item>
        <el-form-item label="设备状态">
          <el-select v-model="filters.status" placeholder="全部状态" clearable style="width: 150px">
            <el-option label="在线" value="online" />
            <el-option label="离线" value="offline" />
            <el-option label="故障" value="fault" />
            <el-option label="维护中" value="maintenance" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属片区">
          <el-select v-model="filters.areaId" placeholder="全部片区" clearable style="width: 150px">
            <el-option v-for="area in areas" :key="area.id" :label="area.name" :value="area.id" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="fetchDevices">查询</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="devices" style="width: 100%" v-loading="loading">
        <el-table-column prop="code" label="设备编号" width="120" />
        <el-table-column prop="name" label="设备名称" />
        <el-table-column prop="type" label="类型" width="100">
          <template #default="{ row }">
            {{ getTypeText(row.type) }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="Area.name" label="所属片区" width="120" />
        <el-table-column prop="address" label="安装地址" show-overflow-tooltip />
        <el-table-column prop="manufacturer" label="厂商" width="120" />
        <el-table-column prop="model" label="型号" width="120" />
        <el-table-column prop="installDate" label="安装日期" width="120">
          <template #default="{ row }">
            {{ row.installDate ? new Date(row.installDate).toLocaleDateString() : '--' }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="openEditDialog(row)">编辑</el-button>
            <el-button type="danger" link size="small" @click="deleteDevice(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        style="margin-top: 20px; justify-content: flex-end"
        layout="total, sizes, prev, pager, next, jumper"
        @current-change="fetchDevices"
        @size-change="fetchDevices"
      />
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle width="700px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="设备编号" prop="code">
              <el-input v-model="form.code" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="设备名称" prop="name">
              <el-input v-model="form.name" />
            </el-form-item>
          </el-col>
        </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="设备类型" prop="type">
              <el-select v-model="form.type" style="width: 100%">
                <el-option label="压力传感器" value="pressure" />
                <el-option label="流量计" value="flow" />
                <el-option label="水质监测" value="quality" />
                <el-option label="液位计" value="level" />
                <el-option label="阀门" value="valve" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="设备状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option label="在线" value="online" />
                <el-option label="离线" value="offline" />
                <el-option label="故障" value="fault" />
                <el-option label="维护中" value="maintenance" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="所属片区" prop="areaId">
              <el-select v-model="form.areaId" style="width: 100%">
                <el-option v-for="area in areas" :key="area.id" :label="area.name" :value="area.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所属管段" prop="pipeSectionId">
              <el-select v-model="form.pipeSectionId" style="width: 100%">
                <el-option v-for="pipe in pipeSections" :key="pipe.id" :label="pipe.name" :value="pipe.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="安装地址" prop="address">
          <el-input v-model="form.address" />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="生产厂商" prop="manufacturer">
              <el-input v-model="form.manufacturer" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="设备型号" prop="model">
              <el-input v-model="form.model" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="通信协议" prop="protocol">
              <el-input v-model="form.protocol" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="安装日期" prop="installDate">
              <el-date-picker v-model="form.installDate" type="date" style="width: 100%" value-format="YYYY-MM-DD" />
            </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitForm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { deviceApi } from '@/api'

const loading = ref(false)
const devices = ref([])
const areas = ref([])
const pipeSections = ref([])
const dialogVisible = ref(false)
const formRef = ref(null)
const isEdit = ref(false)

const filters = reactive({
  type: '',
  status: '',
  areaId: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const form = reactive({
  id: '',
  code: '',
  name: '',
  type: '',
  status: 'offline',
  areaId: '',
  pipeSectionId: '',
  address: '',
  manufacturer: '',
  model: '',
  protocol: '',
  installDate: ''
})

const rules = {
  code: [{ required: true, message: '请输入设备编号', trigger: 'blur' }],
  name: [{ required: true, message: '请输入设备名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择设备类型', trigger: 'change' }]
}

const dialogTitle = computed(() => isEdit.value ? '编辑设备' : '添加设备')

const getTypeText = (type) => {
  const texts = {
    pressure: '压力传感器',
    flow: '流量计',
    quality: '水质监测',
    level: '液位计',
    valve: '阀门'
  }
  return texts[type] || type
}

const getStatusType = (status) => {
  const types = {
    online: 'success',
    offline: 'info',
    fault: 'danger',
    maintenance: 'warning'
  }
  return types[status] || 'info'
}

const getStatusText = (status) => {
  const texts = {
    online: '在线',
    offline: '离线',
    fault: '故障',
    maintenance: '维护中'
  }
  return texts[status] || status
}

const fetchAreas = async () => {
  try {
    const res = await deviceApi.getAreas()
    areas.value = res.data || []
  } catch (e) {
    console.error('获取片区列表失败:', e)
  }
}

const fetchPipeSections = async () => {
  try {
    const res = await deviceApi.getPipeSections()
    pipeSections.value = res.data || []
  } catch (e) {
    console.error('获取管段列表失败:', e)
  }
}

const fetchDevices = async () => {
  loading.value = true
  try {
    const res = await deviceApi.getDevices({
      ...filters,
      page: pagination.page,
      pageSize: pagination.pageSize
    })
    devices.value = res.data?.list || []
    pagination.total = res.data?.total || 0
  } catch (e) {
    console.error('获取设备列表失败:', e)
  } finally {
    loading.value = false
  }
}

const openAddDialog = () => {
  isEdit.value = false
  Object.assign(form, {
    id: '', code: '', name: '', type: '', status: 'offline', areaId: '', pipeSectionId: '', address: '', manufacturer: '', model: '', protocol: '', installDate: ''
  })
  dialogVisible.value = true
}

const openEditDialog = (device) => {
  isEdit.value = true
  Object.assign(form, device)
  dialogVisible.value = true
}

const submitForm = async () => {
  if (!formRef.value) {
    await formRef.value.validate(async (valid) => {
      if (valid) {
        try {
          if (isEdit.value) {
            await deviceApi.updateDevice(form.id, form)
            ElMessage.success('更新成功')
          } else {
            await deviceApi.createDevice(form)
            ElMessage.success('添加成功')
          }
          dialogVisible.value = false
          fetchDevices()
        } catch (e) {
          console.error('保存失败:', e)
        }
      }
    })
  }
}

const deleteDevice = async (device) => {
  try {
    await ElMessageBox.confirm(`确定删除设备 "${device.name}"？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await deviceApi.deleteDevice(device.id)
    ElMessage.success('删除成功')
    fetchDevices()
  } catch (e) {
    if (e !== 'cancel') {
      console.error('删除失败:', e)
    }
  }
}

onMounted(() => {
  fetchAreas()
  fetchPipeSections()
  fetchDevices()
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
