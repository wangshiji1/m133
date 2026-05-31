const { Report } = require('../models');
const reportService = require('../services/reportService');
const fs = require('fs');
const Joi = require('joi');

const reportSchema = Joi.object({
  reportType: Joi.string().valid('daily', 'monthly', 'custom').required(),
  title: Joi.string().max(200).required(),
  periodStart: Joi.date().required(),
  periodEnd: Joi.date().required(),
  areaId: Joi.string().uuid().allow(null),
  format: Joi.string().valid('json', 'csv', 'pdf').default('json'),
  generatedBy: Joi.string().max(100)
});

exports.getReportList = async (req, res) => {
  try {
    const { page = 1, pageSize = 20, reportType, status } = req.query;
    const where = {};
    
    if (reportType) where.reportType = reportType;
    if (status) where.status = status;

    const { count, rows } = await Report.findAndCountAll({
      where,
      offset: (page - 1) * pageSize,
      limit: parseInt(pageSize),
      order: [['createdAt', 'DESC']]
    });

    res.json({
      success: true,
      data: {
        list: rows,
        total: count,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getReportById = async (req, res) => {
  try {
    const report = await Report.findByPk(req.params.id);
    if (!report) {
      return res.status(404).json({ success: false, message: '报表不存在' });
    }

    let data = report.data;
    if (data && typeof data === 'string') {
      data = JSON.parse(data);
    }

    res.json({
      success: true,
      data: {
        ...report.toJSON(),
        data
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.generateReport = async (req, res) => {
  try {
    const { error, value } = reportSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const report = await reportService.createReport(
      value.reportType,
      value.title,
      value.periodStart,
      value.periodEnd,
      value.areaId,
      value.format,
      value.generatedBy
    );

    res.json({
      success: true,
      message: '报表生成完成',
      data: report
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.downloadReport = async (req, res) => {
  try {
    const report = await Report.findByPk(req.params.id);
    if (!report) {
      return res.status(404).json({ success: false, message: '报表不存在' });
    }

    if (report.format === 'csv' && report.filePath && fs.existsSync(report.filePath)) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${report.title}.csv"`);
      fs.createReadStream(report.filePath).pipe(res);
    } else {
      let data = report.data;
      if (data && typeof data === 'string') {
        data = JSON.parse(data);
      }
      
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${report.title}.json"`);
      res.json(data);
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.scheduleDailyReport = async (req, res) => {
  try {
    const { cronTime } = req.body;
    const task = reportService.scheduleDailyReport(cronTime);
    res.json({ success: true, message: '日报定时任务已设置', data: { scheduled: true } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.scheduleMonthlyReport = async (req, res) => {
  try {
    const { cronTime } = req.body;
    const task = reportService.scheduleMonthlyReport(cronTime);
    res.json({ success: true, message: '月报定时任务已设置', data: { scheduled: true } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
