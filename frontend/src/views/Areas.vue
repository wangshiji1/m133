<template>
  <div class="areas">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>片区管理</span>
          <el-button type="primary" size="small" @click="openAddDialog">
            <el-icon><Plus /></el-icon>
            添加片区
          </el-button>
        </div>
      </template>

      <el-table :data="areas" style="width: 100%" v-loading="loading">
        <el-table-column prop="code" label="片区编码" width="150" />
        <el-table-column prop="name" label="片区名称" />
        <el-table-column prop="description" label="描述" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'active' ? 'success' : 'info'">{{ row.status === 'active' ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="180">
          <template #default="{ row }">
            {{ new Date(row.createdAt).toLocaleString() }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="openEditDialog(row)">编辑</el-button>
            <el-button type="success" link size="small" @click="viewArea(row)">查看详情</el-button>
            <el-button type="danger" link size="small" @click="deleteArea(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle width="600px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="片区编码" prop="code">
          <el-input v-model="form.code" />
        </el-form-item>
        <el-form-item label="片区名称" prop="name">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="上级片区" prop="parentId">
          <el-select v-model="form.parentId" style="width: 100%" clearable>
            <el-option v-for="area in parentAreas" :key="area.id" :label="area.name" :value="area.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="form.status" style="width: 100%">
            <el-option label="启用" value="active" />
            <el-option label="停用" value="inactive" />
          </el-select>
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input type="textarea" :rows="3" v-model="form.description" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitForm">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="片区详情" width="700px">
      <el-descriptions v-if="selectedArea" :column="2" border>
        <el-descriptions-item label="片区编码">{{ selectedArea.code }}</el-descriptions-item>
        <el-descriptions-item label="片区名称">{{ selectedArea.name }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="selectedArea.status === 'active' ? 'success' : 'info'">{{ selectedArea.status === 'active' ? '启用' : '停用' }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="创建时间" :span="2">{{ new Date(selectedArea.createdAt).toLocaleString() }}</el-descriptions-item>
        <el-descriptions-item label="描述" :span="2">{{ selectedArea.description || '无' }}</el-descriptions-item>
      </el-descriptions>
      <el-divider />
      <h4>关联设备</h4>
      <el-table :data="areaDevices" style="width: 100%">
        <el-table-column prop="code" label="设备编号" width="120" />
        <el-table-column prop="name" label="设备名称" />
        <el-table-column prop="type" label="类型" width="100">
          <template #default="{ row }">
            {{ getTypeText(row.type) }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'online' ? 'success' : 'info'">{{ row.status === 'online' ? '在线' : '离线' }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { deviceApi } from '@/api'

const loading = ref(false)
const areas = ref([])
const areaDevices = ref([])
const dialogVisible = ref(false)
const detailVisible = ref(false)
const selectedArea = ref(null)
const formRef = ref(null)
const isEdit = ref(false)

const form = reactive({
  id: '',
  code: '',
  name: '',
  parentId: '',
  status: 'active',
  description: ''
})

const rules = {
  code: [{ required: true, message: '请输入片区编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入片区名称', trigger: 'blur' }]
}

const dialogTitle = computed(() => isEdit.value ? '编辑片区' : '添加片区')

const parentAreas = computed(() => {
  return areas.value.filter(a => a.status === 'active')
})

const getTypeText = (type) => {
  const texts = {
    pressure: '压力',
    flow: '流量',
    quality: '水质',
    level: '液位',
    valve: '阀门'
  }
  return texts[type] || type
}

const fetchAreas = async () => {
  loading.value = true
  try {
    const res = await deviceApi.getAreas()
    areas.value = res.data || []
  } catch (e) {
    console.error('获取片区列表失败:', e)
  } finally {
    loading.value = false
  }
}

const openAddDialog = () => {
  isEdit.value = false
  Object.assign(form, {
    id: '', code: '', name: '', parentId: '', status: 'active', description: ''
  })
  dialogVisible.value = true
}

const openEditDialog = (area) => {
  isEdit.value = true
  Object.assign(form, area)
  dialogVisible.value = true
}

const submitForm = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (valid) {
      try {
        if (isEdit.value) {
          await deviceApi.updateArea(form.id, form)
          ElMessage.success('更新成功')
        } else {
          await deviceApi.createArea(form)
          ElMessage.success('添加成功')
        }
        dialogVisible.value = false
        fetchAreas()
      } catch (e) {
        console.error('保存失败:', e)
      }
    }
  })
}

const viewArea = async (area) => {
  selectedArea.value = area
  detailVisible.value = true
  fetchAreaDevices(area.id)
}

const fetchAreaDevices = async (areaId) => {
  try {
    const res = await deviceApi.getDevices({ areaId, pageSize: 100 })
    areaDevices.value = res.data?.list || []
  } catch (e) {
    console.error('获取片区设备失败:', e)
  }
}

const deleteArea = async (area) => {
  try {
    await ElMessageBox.confirm(`确定删除片区 "${area.name}"？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await deviceApi.deleteArea(area.id)
    ElMessage.success('删除成功')
    fetchAreas()
  } catch (e) {
    if (e !== 'cancel') {
      console.error('删除失败:', e)
    }
  }
}

onMounted(() => {
  fetchAreas()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
