import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const rawClientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
const clientUrls = rawClientUrl
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter((origin) => Boolean(origin) && origin !== '*');

if (rawClientUrl.split(',').some((o) => o.trim() === '*')) {
  throw new Error('SECURITY VIOLATION: Wildcard (*) origin is never permitted in CLIENT_URL.');
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  CLIENT_URL: clientUrls[0] || 'http://localhost:3000',
  CLIENT_URLS: clientUrls,
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://bookwise:bookwise_secret@localhost:5432/bookwise_db?schema=public',
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_super_secure_bookwise_2026_xyz',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_super_secure_bookwise_2026_xyz',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || 'rzp_test_bookwise_demo_id',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || 'rzp_test_bookwise_demo_secret',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || 'rzp_webhook_secret_bookwise_demo',
  ENABLE_ONLINE_PAYMENTS: process.env.ENABLE_ONLINE_PAYMENTS === 'true',

  DEFAULT_CITY_LAT: parseFloat(process.env.DEFAULT_CITY_LAT || '19.0760'),
  DEFAULT_CITY_LNG: parseFloat(process.env.DEFAULT_CITY_LNG || '72.8777'),
};

if (process.env.NODE_ENV === 'production') {
  if (
    env.JWT_ACCESS_SECRET.includes('dev_access_secret') ||
    env.JWT_REFRESH_SECRET.includes('dev_refresh_secret') ||
    env.JWT_ACCESS_SECRET.length < 32 ||
    env.JWT_REFRESH_SECRET.length < 32
  ) {
    throw new Error('SECURITY VIOLATION: Production requires secure >=32-char JWT secrets to be set in environment variables.');
  }

  if (!process.env.DATABASE_URL || env.DATABASE_URL.includes('localhost:5432')) {
    throw new Error('CONFIG VIOLATION: Production requires a valid remote DATABASE_URL.');
  }

  if (!process.env.CLIENT_URL || clientUrls.length === 0) {
    throw new Error('CONFIG VIOLATION: Production requires a valid non-wildcard CLIENT_URL to be configured.');
  }
}
