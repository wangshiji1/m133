const { Report, sequelize } = require('../models');
const { queryApi } = require('../config/influxdb');
const redisClient = require('../config/redis');
const cron = require('node-cron');
const fs = require('fs');
const path = require('path');

class ReportService {
  constructor() {
    this.dailyTask = null;
    this.monthlyTask = null;
    this.reportDir = path.join(__dirname, '../../reports');
    this.ensureReportDir();
  }

  ensureReportDir() {
    if (!fs.existsSync(this.reportDir)) {
      fs.mkdirSync(this.reportDir, { recursive: true });
    }
  }

  generateOrderNo() {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `RPT${dateStr}${random}`;
  }

  async getDeviceStatistics() {
    try {
      const { default: axios } = await import('axios');
      const res = await axios.get(`${process.env.DEVICE_SERVICE_URL || 'http://localhost:3001'}/api/devices/statistics/data`);
      return res.data?.data || {};
    } catch (error) {
      console.error('获取设备统计失败:', error.message);
      return {};
    }
  }

  async getAlertStatistics(startDate, endDate) {
    try {
      const [results] = await sequelize.query(`
        SELECT 
          level,
          alertType,
          COUNT(*) as count,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as activeCount
        FROM alert_records
        WHERE createdAt BETWEEN ? AND ?
        GROUP BY level, alertType
      `, { replacements: [startDate, endDate] });
      
      return results;
    } catch (error) {
      console.error('获取告警统计失败:', error.message);
      return [];
    }
  }

  async getSensorDataSummary(deviceType, startDate, endDate) {
    const fluxQuery = `from(bucket: "${process.env.INFLUXDB_BUCKET || 'water-data'}")
      |> range(start: ${new Date(startDate).toISOString()}, stop: ${new Date(endDate).toISOString()})
      |> filter(fn: (r) => r._field == "value")
      |> filter(fn: (r) => r.deviceType == "${deviceType}")
      |> keep(columns: ["_time", "_value", "deviceCode", "deviceType", "areaId"])
      |> group(columns: ["deviceCode", "areaId"])
      |> aggregateWindow(every: 1d, fn: mean, createEmpty: false)
      |> yield(name: "daily")
    `;

    try {
      const rows = await queryApi.collectRows(fluxQuery);
      
      const devices = {};
      for (const row of rows) {
        const key = row.deviceCode;
        if (!devices[key]) {
          devices[key] = {
            deviceCode: key,
            areaId: row.areaId,
            values: [],
            avg: 0,
            max: -Infinity,
            min: Infinity,
            count: 0
          };
        }
        const val = parseFloat(row._value);
        devices[key].values.push(val);
        devices[key].avg += val;
        devices[key].max = Math.max(devices[key].max, val);
        devices[key].min = Math.min(devices[key].min, val);
        devices[key].count++;
      }

      for (const key in devices) {
        devices[key].avg = devices[key].count > 0 ? devices[key].avg / devices[key].count : 0;
      }

      return Object.values(devices);
    } catch (error) {
      console.error(`获取${deviceType}数据失败:`, error.message);
      return [];
    }
  }

  async generateReportData(reportType, periodStart, periodEnd, areaId = null) {
    const pressureData = await this.getSensorDataSummary('pressure', periodStart, periodEnd);
    const flowData = await this.getSensorDataSummary('flow', periodStart, periodEnd);
    const qualityData = await this.getSensorDataSummary('quality', periodStart, periodEnd);
    const levelData = await this.getSensorDataSummary('level', periodStart, periodEnd);
    const deviceStats = await this.getDeviceStatistics();
    const alertStats = await this.getAlertStatistics(periodStart, periodEnd);

    const calculateOverall = (data) => {
      if (data.length === 0) return { avg: 0, max: 0, min: 0, deviceCount: 0 };
      return {
        avg: data.reduce((sum, d) => sum + d.avg, 0) / data.length,
        max: Math.max(...data.map(d => d.max)),
        min: Math.min(...data.map(d => d.min)),
        deviceCount: data.length
      };
    };

    const reportData = {
      periodStart,
      periodEnd,
      reportType,
      generatedAt: new Date().toISOString(),
      summary: {
        pressure: calculateOverall(pressureData),
        flow: calculateOverall(flowData),
        quality: calculateOverall(qualityData),
        level: calculateOverall(levelData)
      },
      deviceData: {
        pressure: pressureData,
        flow: flowData,
        quality: qualityData,
        level: levelData
      },
      deviceStatistics: deviceStats,
      alertStatistics: alertStats,
      areaId
    };

    return reportData;
  }

  async createReport(reportType, title, periodStart, periodEnd, areaId = null, format = 'json', generatedBy = 'system') {
    const report = await Report.create({
      reportType,
      title,
      periodStart,
      periodEnd,
      areaId,
      format,
      generatedBy,
      status: 'generating'
    });

    try {
      const data = await this.generateReportData(reportType, periodStart, periodEnd, areaId);
      
      let filePath = null;
      let fileSize = 0;

      if (format === 'csv') {
        filePath = this.generateCSV(data, report.id);
        fileSize = fs.statSync(filePath).size;
      }

      await report.update({
        status: 'completed',
        data: JSON.stringify(data),
        filePath,
        fileSize,
        generatedAt: new Date()
      });

      return report;
    } catch (error) {
      console.error('生成报表失败:', error);
      await report.update({
        status: 'failed',
        data: JSON.stringify({ error: error.message })
      });
      throw error;
    }
  }

  generateCSV(data, reportId) {
    let csv = '设备编号,片区,平均值,最大值,最小值\n';
    
    ['pressure', 'flow', 'quality', 'level'].forEach(type => {
      csv += `\n# ${type === 'pressure' ? '压力' : type === 'flow' ? '流量' : type === 'quality' ? '水质' : '液位'}\n`;
      data.deviceData[type].forEach(device => {
        csv += `${device.deviceCode},${device.areaId || '-'},${device.avg.toFixed(4)},${device.max.toFixed(4)},${device.min.toFixed(4)}\n`;
      });
    });

    const filePath = path.join(this.reportDir, `report_${reportId}.csv`);
    fs.writeFileSync(filePath, '\uFEFF' + csv);
    return filePath;
  }

  async generateDailyReport() {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    now.setHours(23, 59, 59, 999);

    const title = `管网运行日报 - ${yesterday.toISOString().slice(0, 10)}`;
    return await this.createReport('daily', title, yesterday, now);
  }

  async generateMonthlyReport() {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    const title = `管网运行月报 - ${lastMonth.getFullYear()}年${lastMonth.getMonth() + 1}月`;
    return await this.createReport('monthly', title, lastMonth, lastMonthEnd);
  }

  scheduleDailyReport(cronTime = '0 1 0 * * *') {
    if (this.dailyTask) {
      this.dailyTask.stop();
    }
    this.dailyTask = cron.schedule(cronTime, async () => {
      console.log('开始生成日报...');
      try {
        const report = await this.generateDailyReport();
        console.log(`日报生成完成: ${report.title}`);
      } catch (error) {
        console.error('日报生成失败:', error);
      }
    });
    console.log('日报定时任务已启动');
    return this.dailyTask;
  }

  scheduleMonthlyReport(cronTime = '0 5 0 1 * *') {
    if (this.monthlyTask) {
      this.monthlyTask.stop();
    }
    this.monthlyTask = cron.schedule(cronTime, async () => {
      console.log('开始生成月报...');
      try {
        const report = await this.generateMonthlyReport();
        console.log(`月报生成完成: ${report.title}`);
      } catch (error) {
        console.error('月报生成失败:', error);
      }
    });
    console.log('月报定时任务已启动');
    return this.monthlyTask;
  }

  start() {
    this.scheduleDailyReport();
    this.scheduleMonthlyReport();
  }

  stop() {
    if (this.dailyTask) this.dailyTask.stop();
    if (this.monthlyTask) this.monthlyTask.stop();
    console.log('报表服务已停止');
  }
}

module.exports = new ReportService();
