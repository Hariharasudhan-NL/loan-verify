// Database layer using AsyncStorage only
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface User {
  phone: string;
  name: string;
  role: 'beneficiary' | 'agency';
  created_at: string;
  loan_amount?: number;
  loan_purpose?: string;
}

export interface Submission {
  id: string;
  user_phone: string;
  phone_number: string;
  asset_type: string;
  loan_amount?: number;
  description?: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  image_uri: string;
  synced: boolean;
  ai_verified?: boolean;
  ai_confidence?: number;
  ai_flags?: string[];
  officer_approved?: boolean;
  status: 'pending' | 'ai_verified' | 'ai_rejected' | 'approved' | 'rejected';
  created_at: string;
}

// Storage keys
const STORAGE_KEYS = {
  USERS: 'loan_verify_users',
  SUBMISSIONS: 'loan_verify_submissions',
  CURRENT_USER: 'loan_verify_current_user',
  SYNC_QUEUE: 'loan_verify_sync_queue'
};

// User Management
export const getCurrentUser = async (): Promise<User | null> => {
  try {
    const userJson = await AsyncStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    return userJson ? JSON.parse(userJson) : null;
  } catch (error) {
    console.error('Error getting current user:', error);
    return null;
  }
};

export const setCurrentUser = async (user: User): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
  } catch (error) {
    console.error('Error setting current user:', error);
    throw error;
  }
};

export const getUserByPhone = async (phone: string): Promise<User | null> => {
  try {
    const usersJson = await AsyncStorage.getItem(STORAGE_KEYS.USERS);
    const users: User[] = usersJson ? JSON.parse(usersJson) : [];
    return users.find(user => user.phone === phone) || null;
  } catch (error) {
    console.error('Error getting user by phone:', error);
    return null;
  }
};

export const createUser = async (user: User): Promise<void> => {
  try {
    const usersJson = await AsyncStorage.getItem(STORAGE_KEYS.USERS);
    const users: User[] = usersJson ? JSON.parse(usersJson) : [];
    
    // Check if user already exists
    if (users.find(u => u.phone === user.phone)) {
      throw new Error('User already exists');
    }
    
    users.push(user);
    await AsyncStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  } catch (error) {
    console.error('Error creating user:', error);
    throw error;
  }
};

// Submission Management
export const saveSubmission = async (submission: Omit<Submission, 'id'>): Promise<void> => {
  try {
    const submissionsJson = await AsyncStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
    const submissions: Submission[] = submissionsJson ? JSON.parse(submissionsJson) : [];
    
    const newSubmission: Submission = {
      ...submission,
      id: Math.random().toString(36).substr(2, 9) + Date.now().toString(36)
    };
    
    submissions.push(newSubmission);
    await AsyncStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(submissions));
  } catch (error) {
    console.error('Error saving submission:', error);
    throw error;
  }
};

export const getSubmissions = async (userPhone?: string): Promise<Submission[]> => {
  try {
    const submissionsJson = await AsyncStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
    const submissions: Submission[] = submissionsJson ? JSON.parse(submissionsJson) : [];
    
    if (userPhone) {
      return submissions.filter(sub => sub.user_phone === userPhone);
    }
    
    return submissions;
  } catch (error) {
    console.error('Error getting submissions:', error);
    return [];
  }
};

export const getStats = async (userPhone: string): Promise<any> => {
  try {
    const submissions = await getSubmissions(userPhone);
    
    const stats = {
      total: submissions.length,
      pending: submissions.filter(s => !s.synced).length,
      synced: submissions.filter(s => s.synced).length,
      approved: submissions.filter(s => s.officer_approved === true).length,
      rejected: submissions.filter(s => s.officer_approved === false).length,
      pending_review: submissions.filter(s => s.status === 'pending' && s.synced).length
    };
    
    return stats;
  } catch (error) {
    console.error('Error getting stats:', error);
    return {
      total: 0,
      pending: 0,
      synced: 0,
      approved: 0,
      rejected: 0,
      pending_review: 0
    };
  }
};

export const updateSubmissionStatus = async (id: string, updates: Partial<Submission>): Promise<void> => {
  try {
    const submissionsJson = await AsyncStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
    const submissions: Submission[] = submissionsJson ? JSON.parse(submissionsJson) : [];
    
    const updatedSubmissions = submissions.map(sub => 
      sub.id === id ? { ...sub, ...updates } : sub
    );
    
    await AsyncStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(updatedSubmissions));
  } catch (error) {
    console.error('Error updating submission:', error);
    throw error;
  }
};

export const deleteSubmission = async (id: string): Promise<void> => {
  try {
    const submissionsJson = await AsyncStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
    const submissions: Submission[] = submissionsJson ? JSON.parse(submissionsJson) : [];
    
    const filteredSubmissions = submissions.filter(sub => sub.id !== id);
    await AsyncStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(filteredSubmissions));
  } catch (error) {
    console.error('Error deleting submission:', error);
    throw error;
  }
};

export const clearAllSubmissions = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.SUBMISSIONS);
  } catch (error) {
    console.error('Error clearing submissions:', error);
    throw error;
  }
};

// Sync Queue Management
export const getSyncQueue = async (): Promise<any[]> => {
  try {
    const queueJson = await AsyncStorage.getItem(STORAGE_KEYS.SYNC_QUEUE);
    return queueJson ? JSON.parse(queueJson) : [];
  } catch (error) {
    console.error('Error getting sync queue:', error);
    return [];
  }
};

export const addToSyncQueue = async (item: any): Promise<void> => {
  try {
    const queue = await getSyncQueue();
    queue.push({
      ...item,
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString()
    });
    await AsyncStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(queue));
  } catch (error) {
    console.error('Error adding to sync queue:', error);
    throw error;
  }
};

export const removeFromSyncQueue = async (id: string): Promise<void> => {
  try {
    const queue = await getSyncQueue();
    const filteredQueue = queue.filter(item => item.id !== id);
    await AsyncStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(filteredQueue));
  } catch (error) {
    console.error('Error removing from sync queue:', error);
    throw error;
  }
};

// Auth Management
export const logoutUser = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  } catch (error) {
    console.error('Error during logout:', error);
    throw error;
  }
};

// Initialize database with sample data for demo
export const initializeDemoData = async (): Promise<void> => {
  try {
    // Check if demo data already exists
    const existingSubmissions = await getSubmissions();
    if (existingSubmissions.length > 0) {
      return; // Demo data already exists
    }

    // Create demo submissions
    const demoSubmissions: Omit<Submission, 'id'>[] = [
      {
        user_phone: '9876543210',
        phone_number: '9876543210',
        asset_type: 'Tractor',
        loan_amount: 500000,
        description: 'John Deere 5050D for farm operations',
        latitude: 12.9716,
        longitude: 77.5946,
        timestamp: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
        image_uri: 'https://example.com/tractor1.jpg',
        synced: true,
        ai_verified: true,
        ai_confidence: 0.89,
        ai_flags: [],
        officer_approved: true,
        status: 'approved',
        created_at: new Date().toISOString()
      },
      {
        user_phone: '9876543210',
        phone_number: '9876543210',
        asset_type: 'Livestock',
        loan_amount: 150000,
        description: '10 Jersey cows for dairy farming',
        latitude: 12.9718,
        longitude: 77.5948,
        timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
        image_uri: 'https://example.com/cows1.jpg',
        synced: true,
        ai_verified: true,
        ai_confidence: 0.76,
        ai_flags: ['Low lighting in image'],
        officer_approved: true,
        status: 'approved',
        created_at: new Date().toISOString()
      },
      {
        user_phone: '9876543210',
        phone_number: '9876543210',
        asset_type: 'Irrigation',
        loan_amount: 75000,
        description: 'Solar-powered irrigation system',
        latitude: 12.9715,
        longitude: 77.5945,
        timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
        image_uri: 'https://example.com/irrigation1.jpg',
        synced: false,
        ai_verified: false,
        ai_confidence: 0.45,
        ai_flags: ['Blurry image', 'Equipment not clearly visible'],
        officer_approved: undefined,
        status: 'ai_rejected',
        created_at: new Date().toISOString()
      }
    ];

    // Save demo submissions
    for (const submission of demoSubmissions) {
      await saveSubmission(submission);
    }

    console.log('Demo data initialized successfully');
  } catch (error) {
    console.error('Error initializing demo data:', error);
  }
};

// Clear all app data (for testing/reset)
export const clearAllData = async (): Promise<void> => {
  try {
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.USERS,
      STORAGE_KEYS.SUBMISSIONS,
      STORAGE_KEYS.CURRENT_USER,
      STORAGE_KEYS.SYNC_QUEUE
    ]);
    console.log('All app data cleared');
  } catch (error) {
    console.error('Error clearing all data:', error);
    throw error;
  }
};