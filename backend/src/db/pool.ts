import mysql from 'mysql2/promise';
import { config } from '../config/env.ts';

export const db = mysql.createPool({
  ...config.database,
  connectionLimit: 10,
  queueLimit: 20,
  connectTimeout: 3000,
  enableKeepAlive: true,
});
