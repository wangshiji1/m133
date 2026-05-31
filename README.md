# 市政供水管网监测平台

基于微服务架构的市政供水管网监测平台，实现管网运行参数实时监测、阀门状态监控、设备在线情况管理、多级告警等功能。

## 系统架构

```
┌─────────────────────────────────────────────────────────────────┐
│                         前端应用 (Vue3)                         │
│  ┌─────────┬──────────┬──────────┬──────────┬──────────┐      │
│  │ 监控总览 │ 管网拓扑 │ 实时监测 │ 历史数据 │ 告警中心 │ ...  │
│  └─────────┴──────────┴──────────┴──────────┴──────────┘      │
└──────────────────────────────┬──────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────┐
│                        API Gateway (Nginx)                       │
└──────────────┬──────────────────┬──────────────────┬───────────┘
               │                  │                  │
┌──────────────▼─────┐  ┌────────▼──────┐  ┌───────▼──────────┐
│  设备管理服务     │  │  数据采集服务  │  │  告警服务        │
│  (3001)           │  │  (3002)       │  │  (3003)          │
│  - 片区管理       │  │  - 数据接收    │  │  - 告警规则      │
│  - 管段管理       │  │  - 数据存储    │  │  - 告警检测      │
│  - 设备台账       │  │  - 数据查询    │  │  - 告警通知      │
└────────┬──────────┘  └───────┬────────┘  └────────┬─────────┘
         │                       │                   │
┌────────▼────────┐     ┌──────▼──────────┐  ┌───▼──────────┐
│   PostgreSQL    │     │   InfluxDB      │  │    Redis     │
│   (关系数据库)  │     │   (时序数据库)  │  │  (缓存/队列) │
│   - 设备台账    │     │   - 监测数据    │  │  - 实时数据   │
│   - 管网拓扑    │     │   - 历史数据    │  │  - 告警队列   │
└─────────────────┘     └─────────────────┘  └───────────────┘
```

## 功能特性

### 核心功能

- **实时监测**: 压力、流量、水质、液位数据实时采集与展示
- **管网拓扑**: 可视化展示管网结构，支持缩放、节点详情查看
- **设备管理**: 设备台账管理，按片区、管段分组
- **历史数据**: 多维度查询与分析，支持数据导出
- **多级告警**: 压力异常、水质超标、流量突变等告警规则
- **阀门控制**: 远程阀门状态监控与控制

### 技术特点

- 微服务架构，各服务独立部署
- 时序数据库存储监测数据，高效查询
- 关系数据库管理设备台账，数据完整性
- Redis缓存实时数据，提升响应速度
- 前端Vue3 + Element Plus，现代化界面
- Docker容器化部署，一键启动

## 快速开始

### 环境要求

- Docker & Docker Compose
- Node.js 18+ (开发环境)
- PostgreSQL 15+
- InfluxDB 2.7+
- Redis 7+

### 一键启动 (Docker)

```bash
# 克隆项目
git clone <repository-url>
cd m133

# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps
```

启动后访问: http://localhost:8080

### 开发模式

#### 1. 启动基础设施

```bash
# 启动数据库、Redis、InfluxDB
docker-compose up -d postgres influxdb redis
```

#### 2. 启动后端服务

```bash
# 设备管理服务
cd services/device-service
npm install
npm run dev

# 数据采集服务 (新终端)
cd services/collection-service
npm install
npm run dev

# 告警服务 (新终端)
cd services/alert-service
npm install
npm run dev
```

#### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

访问: http://localhost:8080

## 服务端口

| 服务 | 端口 | 说明 |
|------|------|------|
| 前端 | 8080 | Web界面 |
| 设备管理服务 | 3001 | 设备、片区、管段管理 |
| 数据采集服务 | 3002 | 监测数据接收与查询 |
| 告警服务 | 3003 | 告警规则与检测 |
| PostgreSQL | 5432 | 关系数据库 |
| InfluxDB | 8086 | 时序数据库 |
| Redis | 6379 | 缓存服务 |

## API文档

### 设备管理服务 (http://localhost:3001/api)

#### 片区管理
- `GET /areas` - 获取片区列表
- `GET /areas/:id` - 获取片区详情
- `POST /areas` - 创建片区
- `PUT /areas/:id` - 更新片区
- `DELETE /areas/:id` - 删除片区
- `GET /areas/statistics/data` - 获取片区统计

#### 设备管理
- `GET /devices` - 获取设备列表
- `GET /devices/:id` - 获取设备详情
- `POST /devices` - 创建设备
- `PUT /devices/:id` - 更新设备
- `DELETE /devices/:id` - 删除设备
- `GET /devices/statistics/data` - 获取设备统计

#### 管段管理
- `GET /pipe-sections` - 获取管段列表
- `GET /pipe-sections/topology/data` - 获取管网拓扑

#### 阀门管理
- `GET /valves` - 获取阀门列表
- `POST /valves/control` - 控制阀门

### 数据采集服务 (http://localhost:3002/api)

- `POST /data` - 提交单条数据
- `POST /data/batch` - 批量提交数据
- `GET /data/latest` - 获取最新数据
- `GET /data/history` - 获取历史数据
- `GET /dashboard/realtime` - 实时仪表板数据

### 告警服务 (http://localhost:3003/api)

#### 告警规则
- `GET /rules` - 获取规则列表
- `POST /rules` - 创建规则
- `PUT /rules/:id` - 更新规则
- `DELETE /rules/:id` - 删除规则
- `POST /rules/init/defaults` - 初始化默认规则

#### 告警记录
- `GET /records` - 获取告警列表
- `GET /records/active` - 获取活动告警
- `GET /records/statistics/data` - 获取告警统计
- `POST /records/:id/acknowledge` - 确认告警
- `POST /records/:id/resolve` - 解决告警
- `POST /records/:id/close` - 关闭告警

## 数据格式

### 监测数据上报

```json
{
  "deviceCode": "P001",
  "deviceType": "pressure",
  "value": 0.35,
  "unit": "MPa",
  "areaId": "uuid-area-001",
  "pipeSectionId": "uuid-pipe-001",
  "timestamp": "2024-01-01T12:00:00Z"
}
```

### 设备类型说明

| 类型 | 说明 | 单位 |
|------|------|------|
| pressure | 压力传感器 | MPa |
| flow | 流量计 | m³/h |
| quality | 水质监测仪 | NTU |
| level | 液位计 | % |
| valve | 阀门 | - |

### 告警级别

| 级别 | 颜色 | 说明 |
|------|------|------|
| info | 蓝色 | 信息通知 |
| warning | 橙色 | 警告提示 |
| critical | 红色 | 严重告警 |

## 默认告警规则

系统预置以下告警规则，可在"系统设置"中调整：

1. **压力过高告警**: 压力 > 0.6MPa，持续60秒
2. **压力过低告警**: 压力 < 0.14MPa，持续60秒
3. **流量突变告警**: 流量变化 > 50%，持续30秒
4. **水质超标告警**: 浊度 > 1.0NTU，持续120秒
5. **液位过高告警**: 液位 > 80%，持续60秒
6. **液位过低告警**: 液位 < 20%，持续60秒

## 目录结构

```
m133/
├── services/
│   ├── device-service/          # 设备管理服务
│   │   ├── src/
│   │   │   ├── config/          # 配置文件
│   │   │   ├── controllers/     # 控制器
│   │   │   ├── models/          # 数据模型
│   │   │   ├── routes/          # 路由
│   │   │   └── index.js         # 入口
│   │   ├── Dockerfile
│   │   └── package.json
│   ├── collection-service/      # 数据采集服务
│   │   └── ...
│   └── alert-service/           # 告警服务
│       └── ...
├── frontend/                     # 前端应用
│   ├── src/
│   │   ├── views/               # 页面组件
│   │   ├── api/                 # API接口
│   │   ├── router/              # 路由配置
│   │   └── main.js              # 入口
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml           # Docker编排
└── README.md
```

## 开发指南

### 添加新的设备类型

1. 在 `services/device-service/src/models/Device.js` 中添加类型枚举
2. 在前端 `src/views/` 中添加对应的数据展示组件
3. 更新 `src/api/index.js` 中的类型映射

### 自定义告警规则

1. 进入"系统设置" -> "告警规则"
2. 点击"添加规则"
3. 设置设备类型、告警类型、阈值、比较方式等参数

### 模拟数据测试

使用curl或Postman向数据采集服务发送测试数据：

```bash
curl -X POST http://localhost:3002/api/data \
  -H "Content-Type: application/json" \
  -d '{
    "deviceCode": "TEST-P001",
    "deviceType": "pressure",
    "value": 0.45,
    "unit": "MPa"
  }'
```

## 注意事项

1. **生产环境**: 请修改默认密码和Token
2. **数据持久化**: Docker volumes已配置，数据不会因容器重启丢失
3. **备份策略**: 建议定期备份PostgreSQL和InfluxDB数据
4. **性能优化**: 大规模部署时考虑集群部署方案

## 技术栈

### 后端
- Node.js + Express
- PostgreSQL + Sequelize
- InfluxDB
- Redis

### 前端
- Vue 3
- Vite
- Element Plus
- ECharts
- Pinia
- Vue Router

## License

MIT
