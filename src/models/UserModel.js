const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const userAttributes = {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userid: {
    type: DataTypes.INTEGER,
    unique: true,
    allowNull: false,
  },
  username: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  phone: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  phone_code: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  user_type: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  profile_pic: {
    type: DataTypes.STRING,
    allowNull: true,
  },
};

const User = sequelize
  ? sequelize.define('User', userAttributes, {
      tableName: 'users',
      timestamps: false,
    })
  : {
      isMockModel: true,
      tableName: 'users',
      rawAttributes: userAttributes,
    };

module.exports = User;
