const { InfluxDB } = require('@influxdata/influxdb-client');
require('dotenv').config();

const influxDB = new InfluxDB({
  url: process.env.INFLUXDB_URL || 'http://localhost:8086',
  token: process.env.INFLUXDB_TOKEN || 'water-token-12345'
});

const queryApi = influxDB.getQueryApi(
  process.env.INFLUXDB_ORG || 'water-org'
);

module.exports = {
  influxDB,
  queryApi
};
