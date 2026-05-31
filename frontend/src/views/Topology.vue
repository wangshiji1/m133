<template>
  <div class="topology">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>管网拓扑图</span>
          <div class="header-actions">
            <el-select v-model="selectedArea" placeholder="选择片区" size="small" style="width: 150px" clearable @change="filterByArea">
              <el-option v-for="area in areaList" :key="area.id" :label="area.name" :value="area.id" />
            </el-select>
            <el-button-group>
              <el-button size="small" @click="zoomIn">放大</el-button>
              <el-button size="small" @click="zoomOut">缩小</el-button>
              <el-button size="small" @click="resetZoom">重置</el-button>
            </el-button-group>
            <el-button type="primary" size="small" @click="refreshTopology">
              <el-icon><Refresh /></el-icon>
              刷新
            </el-button>
          </div>
        </div>
      </template>
      <div class="topology-container">
        <div class="topology-sidebar">
          <h4>图例</h4>
          <div class="legend-item">
            <span class="legend-icon area"></span>
            <span>片区</span>
          </div>
          <div class="legend-item">
            <span class="legend-icon pipe"></span>
            <span>管段</span>
          </div>
          <div class="legend-item">
            <span class="legend-icon device online"></span>
            <span>在线设备</span>
          </div>
          <div class="legend-item">
            <span class="legend-icon device offline"></span>
            <span>离线设备</span>
          </div>
          <div class="legend-item">
            <span class="legend-icon device fault"></span>
            <span>故障设备</span>
          </div>
          
          <el-divider />
          
          <h4>层级控制</h4>
          <div class="level-control">
            <el-checkbox v-model="showLevel1" @change="updateVisibleNodes">片区</el-checkbox>
            <el-checkbox v-model="showLevel2" @change="updateVisibleNodes">管段</el-checkbox>
            <el-checkbox v-model="showLevel3" @change="updateVisibleNodes">设备</el-checkbox>
          </div>

          <el-divider />
          
          <h4>设备类型</h4>
          <div class="legend-item">
            <el-icon><Position /></el-icon>
            <span>压力传感器</span>
          </div>
          <div class="legend-item">
            <el-icon><TrendCharts /></el-icon>
            <span>流量计</span>
          </div>
          <div class="legend-item">
            <el-icon><Watermelon /></el-icon>
            <span>水质监测</span>
          </div>
          <div class="legend-item">
            <el-icon><Histogram /></el-icon>
            <span>液位计</span>
          </div>
          <div class="legend-item">
            <el-icon><Switch /></el-icon>
            <span>阀门</span>
          </div>

          <el-divider />

          <div class="node-stat">
            <div>总节点数: {{ topologyData.nodes.length }}</div>
            <div>显示节点: {{ visibleNodes.length }}</div>
          </div>
        </div>
        <div class="topology-content" ref="topologyRef" @scroll="handleScroll">
          <div class="topology-canvas" :style="canvasStyle">
            <div v-for="node in visibleNodes" :key="node.id" 
                 class="topology-node"
                 :class="[node.type, node.status, { collapsed: node.collapsed }]"
                 :style="getNodeStyle(node)"
                 @click="handleNodeClick(node)">
              <el-tooltip :content="getNodeTooltip(node)" placement="top">
                <div class="node-content">
                  <el-icon v-if="node.type === 'area'"><OfficeBuilding /></el-icon>
                  <el-icon v-else-if="node.type === 'pipe'"><Connection /></el-icon>
                  <el-icon v-else-if="node.type === 'pressure'"><Position /></el-icon>
                  <el-icon v-else-if="node.type === 'flow'"><TrendCharts /></el-icon>
                  <el-icon v-else-if="node.type === 'quality'"><Watermelon /></el-icon>
                  <el-icon v-else-if="node.type === 'level'"><Histogram /></el-icon>
                  <el-icon v-else-if="node.type === 'valve'"><Switch /></el-icon>
                  <span class="node-name">{{ node.name }}</span>
                  <span v-if="node.childrenCount" class="children-count">({{ node.childrenCount }})</span>
                </div>
              </el-tooltip>
            </div>
          </div>
          <div v-if="topologyData.nodes.length === 0" class="empty-state">
            <el-empty description="暂无管网数据，请先添加片区和设备" />
          </div>
        </div>
      </div>
    </el-card>

    <el-dialog v-model="nodeDetailVisible" :title="selectedNode?.name" width="600px">
      <el-descriptions v-if="selectedNode" :column="2" border>
        <el-descriptions-item label="类型">{{ getNodeTypeText(selectedNode.type) }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="getStatusType(selectedNode.status)">{{ getStatusText(selectedNode.status) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="ID" :span="2">{{ selectedNode.id }}</el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button @click="nodeDetailVisible = false">关闭</el-button>
        <el-button type="primary" v-if="selectedNode?.level === 3" @click="viewDeviceData">查看数据</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { deviceApi } from '@/api'

const router = useRouter()
const topologyRef = ref(null)
const topologyData = reactive({ nodes: [], links: [] })
const scale = ref(1)
const nodeDetailVisible = ref(false)
const selectedNode = ref(null)
const selectedArea = ref('')
const areaList = ref([])
const showLevel1 = ref(true)
const showLevel2 = ref(true)
const showLevel3 = ref(true)
const dataCache = ref(null)
const cacheTime = ref(0)
const CACHE_DURATION = 5 * 60 * 1000

const canvasStyle = computed(() => ({
  transform: `scale(${scale.value})`,
  transformOrigin: 'center center'
}))

const visibleNodes = computed(() => {
  let nodes = topologyData.nodes

  if (selectedArea.value) {
    nodes = nodes.filter(n => n.areaId === selectedArea.value || n.id === selectedArea.value)
  }

  const visibleLevels = []
  if (showLevel1.value) visibleLevels.push(1)
  if (showLevel2.value) visibleLevels.push(2)
  if (showLevel3.value) visibleLevels.push(3)
  
  nodes = nodes.filter(n => visibleLevels.includes(n.level))

  return nodes
})

const getNodeStyle = (node) => {
  const baseX = 100 + (node.level - 1) * 250
  const baseY = 80
  const offset = node.id.charCodeAt(node.id.length - 1) % 100
  return {
    left: `${baseX + offset}px`,
    top: `${baseY + (parseInt(node.id.slice(-2)) || 0) * 80}px`
  }
}

const getNodeTooltip = (node) => {
  return `${node.name}\n类型: ${getNodeTypeText(node.type)}\n状态: ${getStatusText(node.status || 'normal')}`
}

const getNodeTypeText = (type) => {
  const texts = {
    area: '片区',
    pipe: '管段',
    pressure: '压力传感器',
    flow: '流量计',
    quality: '水质监测仪',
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
    normal: 'success',
    maintenance: 'warning'
  }
  return types[status] || 'info'
}

const getStatusText = (status) => {
  const texts = {
    online: '在线',
    offline: '离线',
    fault: '故障',
    normal: '正常',
    maintenance: '维护中'
  }
  return texts[status] || status
}

const zoomIn = () => {
  if (scale.value < 2) scale.value += 0.1
}

const zoomOut = () => {
  if (scale.value > 0.5) scale.value -= 0.1
}

const resetZoom = () => {
  scale.value = 1
}

const handleScroll = () => {
}

const updateVisibleNodes = () => {
}

const filterByArea = () => {
}

const loadAreaList = async () => {
  try {
    const res = await deviceApi.getAreas()
    areaList.value = res.data || []
  } catch (e) {
    console.error('获取片区列表失败:', e)
  }
}

const refreshTopology = async (force = false) => {
  const now = Date.now()
  
  if (!force && dataCache.value && now - cacheTime.value < CACHE_DURATION) {
    Object.assign(topologyData, dataCache.value)
    return
  }

  try {
    const res = await deviceApi.getTopology()
    const data = res.data || { nodes: [], links: [] }
    Object.assign(topologyData, data)
    
    dataCache.value = data
    cacheTime.value = now
  } catch (e) {
    console.error('获取拓扑数据失败:', e)
  }
}

const handleNodeClick = (node) => {
  selectedNode.value = node
  nodeDetailVisible.value = true
}

const viewDeviceData = () => {
  if (selectedNode.value) {
    router.push(`/realtime?deviceId=${selectedNode.value.id}`)
    nodeDetailVisible.value = false
  }
}

onMounted(() => {
  loadAreaList()
  refreshTopology()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.topology-container {
  display: flex;
  height: 600px;
}

.topology-sidebar {
  width: 180px;
  padding: 16px;
  border-right: 1px solid #ebeef5;
  overflow-y: auto;
}

.topology-sidebar h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #303133;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  color: #606266;
}

.legend-icon {
  width: 16px;
  height: 16px;
  border-radius: 50%;
}

.legend-icon.area {
  background: #409eff;
}

.legend-icon.pipe {
  background: #67c23a;
}

.legend-icon.device.online {
  background: #67c23a;
}

.legend-icon.device.offline {
  background: #909399;
}

.legend-icon.device.fault {
  background: #f56c6c;
}

.topology-content {
  flex: 1;
  position: relative;
  overflow: auto;
  background: #fafafa;
}

.topology-canvas {
  position: relative;
  min-width: 100%;
  min-height: 100%;
  transition: transform 0.3s;
}

.topology-node {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  white-space: nowrap;
}

.topology-node.area {
  background: #409eff;
  color: white;
  min-width: 100px;
}

.topology-node.pipe {
  background: #67c23a;
  color: white;
  min-width: 80px;
}

.topology-node.pressure,
.topology-node.flow,
.topology-node.quality,
.topology-node.level,
.topology-node.valve {
  background: white;
  border: 2px solid #dcdfe6;
  color: #303133;
}

.topology-node.online {
  border-color: #67c23a;
}

.topology-node.offline {
  border-color: #909399;
  opacity: 0.6;
}

.topology-node.fault {
  border-color: #f56c6c;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(245, 108, 108, 0.4); }
  50% { box-shadow: 0 0 0 10px rgba(245, 108, 108, 0); }
}

.node-content {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}

.node-name {
  font-weight: 500;
}

.empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.level-control {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.node-stat {
  font-size: 12px;
  color: #606266;
}

.node-stat div {
  margin-bottom: 4px;
}

.children-count {
  font-size: 10px;
  color: #909399;
  margin-left: 4px;
}

.topology-node.collapsed {
  opacity: 0.5;
}
</style>
