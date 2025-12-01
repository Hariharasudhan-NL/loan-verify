// API endpoints and app constants
export const API_BASE_URL = 'https://your-backend-api.com/api/v1';

export const API_ENDPOINTS = {
  // Authentication
  SEND_OTP: '/auth/send-otp',
  VERIFY_OTP: '/auth/verify-otp',
  LOGIN: '/auth/login',
  LOGOUT: '/auth/logout',
  
  // Submissions
  SUBMISSIONS: '/submissions',
  UPLOAD_MEDIA: '/upload/media',
  
  // Users
  USERS: '/users',
  PROFILE: '/users/profile',
  
  // Analytics
  STATS: '/analytics/stats',
  REPORTS: '/analytics/reports'
};

export const APP_CONSTANTS = {
  // App Info
  APP_NAME: 'Loan Asset Verifier',
  VERSION: '1.0.0',
  
  // Limits
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  MAX_PHOTOS_PER_SUBMISSION: 5,
  MAX_DESCRIPTION_LENGTH: 500,
  
  // Sync
  SYNC_INTERVAL: 30000, // 30 seconds
  MAX_RETRY_ATTEMPTS: 3,
  
  // Validation
  SUPPORTED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/jpg'],
  SUPPORTED_VIDEO_TYPES: ['video/mp4', 'video/quicktime'],
  
  // Demo
  DEMO_OFFICER_PHONE: '9876543210',
  DEMO_OTP: '123456'
};

export const ASSET_TYPES = [
  { type: 'Tractor', emoji: '🚜', description: 'Agricultural tractor' },
  { type: 'Harvester', emoji: '🌾', description: 'Crop harvesting machine' },
  { type: 'Plough', emoji: '⚒️', description: 'Soil preparation equipment' },
  { type: 'Livestock', emoji: '🐄', description: 'Cattle, goats, poultry' },
  { type: 'Irrigation', emoji: '💧', description: 'Pumps, pipes, systems' },
  { type: 'Vehicle', emoji: '🚗', description: 'Transport vehicle' },
  { type: 'Equipment', emoji: '🔧', description: 'Other farm equipment' },
  { type: 'Construction', emoji: '🏗️', description: 'Building materials' }
];