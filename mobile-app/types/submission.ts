// Type definitions for loan verification submissions
export interface AssetSubmission {
  id: string;
  imageUri: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  asset_type: string;
  loan_amount?: number;
  description?: string;
  status: 'pending' | 'ai_verified' | 'ai_rejected' | 'approved' | 'rejected';
  ai_confidence?: number;
  ai_flags?: string[];
  is_synced: boolean;
  created_at: string;
}

export interface User {
  phone: string;
  name: string;
  role: 'beneficiary' | 'agency';
  created_at: string;
  loan_amount?: number;
  loan_purpose?: string;
}

export interface AIValidationResult {
  isValid: boolean;
  confidence: number;
  assetType: string;
  flags: string[];
  suggestions: string[];
}

export interface SyncQueueItem {
  id: string;
  type: 'SUBMISSION' | 'UPDATE_STATUS' | 'DELETE';
  data: any;
  timestamp: string;
  retryCount: number;
}

export interface AppStats {
  total: number;
  pending: number;
  synced: number;
  approved: number;
  rejected: number;
  pending_review: number;
}