<template>
  <div class="settings">
    <el-card>
      <template #header>
        <span>系统设置</span>
      </template>

      <el-tabs v-model="activeTab">
        <el-tab-pane label="告警规则" name="rules">
          <div class="rules-section">
            <div class="section-header">
              <el-button type="primary" size="small" @click="openAddRuleDialog">
                <el-icon><Plus /></el-icon>
                添加规则
              </el-button>
              <el-button size="small" @click="initDefaultRules">初始化默认规则</el-button>
            </div>
            
            <el-table :data="rules" style="width: 100%" v-loading="loading">
              <el-table-column prop="name" label="规则名称" />
              <el-table-column prop="deviceType" label="设备类型" width="120">
                <template #default="{ row }">
                  {{ getDeviceTypeText(row.deviceType) }}
                </template>
              </el-table-column>
              <el-table-column prop="alertType" label="告警类型" width="150">
                <template #default="{ row }">
                  {{ getAlertTypeText(row.alertType) }}
                </template>
              </el-table-column>
              <el-table-column prop="level" label="级别" width="100">
                <template #default="{ row }">
                  <el-tag :type="getLevelType(row.level)">{{ getLevelText(row.level) }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="threshold" label="阈值" width="100">
                <template #default="{ row }">
                  {{ row.threshold }}
                </template>
              </el-table-column>
              <el-table-column prop="comparison" label="比较方式" width="100">
                <template #default="{ row }">
                  {{ getComparisonText(row.comparison) }}
                </template>
              </el-table-column>
              <el-table-column prop="enabled" label="状态" width="100">
                <template #default="{ row }">
                  <el-switch v-model="row.enabled" @change="toggleRule(row)" />
                </template>
              </el-table-column>
              <el-table-column label="操作" width="150">
                <template #default="{ row }">
                  <el-button type="primary" link size="small" @click="openEditRuleDialog(row)">编辑</el-button>
                  <el-button type="danger" link size="small" @click="deleteRule(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>
        
        <el-tab-pane label="系统配置" name="config">
          <el-form label-width="150px" style="max-width: 600px">
            <el-form-item label="数据采集间隔">
              <el-select v-model="config.collectInterval" style="width: 200px">
                <el-option label="30秒" value="30" />
                <el-option label="1分钟" value="60" />
                <el-option label="5分钟" value="300" />
                <el-option label="10分钟" value="600" />
              </el-select>
            </el-form-item>
            <el-form-item label="告警检测间隔">
              <el-select v-model="config.alertCheckInterval" style="width: 200px">
                <el-option label="30秒" value="30" />
                <el-option label="1分钟" value="60" />
                <el-option label="5分钟" value="300" />
              </el-select>
            </el-form-item>
            <el-form-item label="数据保留天数">
              <el-input-number v-model="config.dataRetentionDays" :min="7" :max="365" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary">保存配置</el-button>
            </el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="通知设置" name="notification">
          <el-form label-width="150px" style="max-width: 600px">
            <el-form-item label="邮件通知">
              <el-switch v-model="notification.emailEnabled" />
            </el-form-item>
            <el-form-item label="接收邮箱">
              <el-input v-model="notification.email" placeholder="多个邮箱用逗号分隔" type="textarea" :rows="3" />
            </el-form-item>
            <el-form-item label="Webhook地址">
              <el-input v-model="notification.webhookUrl" placeholder="http://..." />
            </el-form-item>
            <el-form-item>
              <el-button type="primary">保存设置</el-button>
            </el-form-item>
          </el-form>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-dialog v-model="ruleDialogVisible" :title="ruleDialogTitle" width="600px">
      <el-form :model="ruleForm" :rules="ruleRules" ref="ruleFormRef" label-width="120px">
        <el-form-item label="规则名称" prop="name">
          <el-input v-model="ruleForm.name" />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="设备类型" prop="deviceType">
              <el-select v-model="ruleForm.deviceType" style="width: 100%">
                <el-option label="压力传感器" value="pressure" />
                <el-option label="流量计" value="flow" />
                <el-option label="水质监测" value="quality" />
                <el-option label="液位计" value="level" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="告警类型" prop="alertType">
              <el-select v-model="ruleForm.alertType" style="width: 100%">
                <el-option label="压力过低" value="pressure_low" />
                <el-option label="压力过高" value="pressure_high" />
                <el-option label="流量突变" value="flow_surge" />
                <el-option label="流量下降" value="flow_drop" />
                <el-option label="水质超标" value="quality_exceed" />
                <el-option label="液位过高" value="level_high" />
                <el-option label="液位过低" value="level_low" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="告警级别" prop="level">
              <el-select v-model="ruleForm.level" style="width: 100%">
                <el-option label="信息" value="info" />
                <el-option label="警告" value="warning" />
                <el-option label="严重" value="critical" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="比较方式" prop="comparison">
              <el-select v-model="ruleForm.comparison" style="width: 100%">
                <el-option label="大于" value="gt" />
                <el-option label="小于" value="lt" />
                <el-option label="大于等于" value="gte" />
                <el-option label="小于等于" value="lte" />
                <el-option label="等于" value="eq" />
                <el-option label="不等于" value="ne" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="阈值" prop="threshold">
          <el-input-number v-model="ruleForm.threshold" :min="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="持续时间(秒)" prop="duration">
          <el-input-number v-model="ruleForm.duration" :min="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="ruleForm.enabled" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input type="textarea" :rows="2" v-model="ruleForm.description" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitRuleForm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { alertApi } from '@/api'

const activeTab = ref('rules')
const loading = ref(false)
const rules = ref([])
const ruleDialogVisible = ref(false)
const ruleFormRef = ref(null)
const isEditRule = ref(false)

const config = reactive({
  collectInterval: '60',
  alertCheckInterval: '30',
  dataRetentionDays: 90
})

const notification = reactive({
  emailEnabled: true,
  email: '',
  webhookUrl: ''
})

const ruleForm = reactive({
  id: '',
  name: '',
  deviceType: '',
  alertType: '',
  level: 'warning',
  threshold: 0,
  comparison: 'gt',
  duration: 60,
  enabled: true,
  description: ''
})

const ruleRules = {
  name: [{ required: true, message: '请输入规则名称', trigger: 'blur' },
  deviceType: [{ required: true, message: '请选择设备类型', trigger: 'change' },
  alertType: [{ required: true, message: '请选择告警类型', trigger: 'change' }
}

const ruleDialogTitle = computed(() => isEditRule.value ? '编辑规则' ? '添加规则'

const getDeviceTypeText = (type) => {
  const texts = { pressure: '压力', flow: '流量', quality: '水质', level: '液位' }
  return texts[type] || type
}

const getAlertTypeText = (type) => {
  const texts = {
    pressure_low: '压力过低',
    pressure_high: '压力过高',
    flow_surge: '流量突变',
    flow_drop: '流量下降',
    quality_exceed: '水质超标',
    level_high: '液位过高',
    level_low: '液位过低'
  }
  return texts[type] || type
}

const getLevelType = (level) => {
  const types = { info: 'info', warning: 'warning', critical: 'danger' }
  return types[level] || 'info'
}

const getLevelText = (level) => {
  const texts = { info: '信息', warning: '警告', critical: '严重' }
  return texts[level] || '未知'
}

const getComparisonText = (comp) => {
  const texts = { gt: '大于', lt: '小于', gte: '大于等于', lte: '小于等于', eq: '等于', ne: '不等于' }
  return texts[comp] || comp
}

const fetchRules = async () => {
  loading.value = true
  try {
    const res = await alertApi.getRules()
    rules.value = res.data || []
  } catch (e) {
    console.error('获取告警规则失败:', e)
  } finally {
    loading.value = false
  }
}

const initDefaultRules = async () => {
  try {
    await alertApi.initDefaultRules()
    ElMessage.success('初始化成功')
    fetchRules()
  } catch (e) {
    console.error('初始化默认规则失败:', e)
  }
}

const openAddRuleDialog = () => {
  isEditRule.value = false
  Object.assign(ruleForm, { id: '', name: '', deviceType: '', alertType: '', level: 'warning', threshold: 0, comparison: 'gt', duration: 60, enabled: true, description: '' })
  ruleDialogVisible.value = true
}

const openEditRuleDialog = (rule) => {
  isEditRule.value = true
  Object.assign(ruleForm, rule)
  ruleDialogVisible.value = true
}

const submitRuleForm = async () => {
  if (!ruleFormRef.value) return
  await ruleFormRef.value.validate(async (valid) => {
    if (valid) {
      try {
        if (isEditRule.value) {
          await alertApi.updateRule(ruleForm.id, ruleForm)
          ElMessage.success('更新成功')
        } else {
          await alertApi.createRule(ruleForm)
          ElMessage.success('添加成功')
        }
        ruleDialogVisible.value = false
        fetchRules()
      } catch (e) {
        console.error('保存失败:', e)
      }
    }
  })
}

const toggleRule = async (rule) => {
  try {
    await alertApi.toggleRule(rule.id, rule.enabled)
  } catch (e) {
    console.error('切换状态失败:', e)
  }
}

const deleteRule = async (rule) => {
  try {
    await ElMessageBox.confirm(`确定删除规则 "${rule.name}"？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await alertApi.deleteRule(rule.id)
    ElMessage.success('删除成功')
    fetchRules()
  } catch (e) {
    if (e !== 'cancel') {
      console.error('删除失败:', e)
    }
  }
}

onMounted(() => {
  fetchRules()
})
</script>

<style scoped>
.section-header {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 20px;
  gap: 10px;
}
</style>
