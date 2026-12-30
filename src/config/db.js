const { Sequelize } = require('sequelize');
const { getSupabaseConfig } = require('./supabase');

const config = getSupabaseConfig();

let sequelize = null;

if (config.effectiveMode === 'supabase' && config.dbUrl) {
  sequelize = new Sequelize(config.dbUrl, {
    dialect: 'postgres',
    logging: false,
    dialectOptions: config.sslEnabled
      ? {
          ssl: {
            require: true,
            rejectUnauthorized: false,
          },
        }
      : {},
  });
}

function isMockMode() {
  return sequelize === null;
}

module.exports = {
  sequelize,
  isMockMode,
  getSupabaseConfig,
};
