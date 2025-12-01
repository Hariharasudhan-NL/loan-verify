// hooks/useOffline.tsx
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface OfflineContextType {
  isOnline: boolean;
  isSyncing: boolean;
  queueLength: number;
  addToQueue: (item: any) => Promise<void>;
  triggerSync: () => Promise<void>;
}

const SyncContext = createContext<OfflineContextType>({} as OfflineContextType);

export function useOffline() {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useOffline must be used within an OfflineProvider');
  }
  return context;
}

interface OfflineProviderProps {
  children: ReactNode;
}

export function OfflineProvider({ children }: OfflineProviderProps) {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [queueLength, setQueueLength] = useState(0);

  // Load queue length only once on mount
  useEffect(() => {
    loadQueueLength();
  }, []); // Empty dependency array - runs only once

  const loadQueueLength = async () => {
    try {
      const queue = await AsyncStorage.getItem('sync_queue');
      const queueData = queue ? JSON.parse(queue) : [];
      setQueueLength(queueData.length);
    } catch (error) {
      console.error('Error loading queue length:', error);
    }
  };

  const addToQueue = async (item: any) => {
    try {
      const queue = await AsyncStorage.getItem('sync_queue');
      const queueData = queue ? JSON.parse(queue) : [];
      
      const newItem = {
        ...item,
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        retries: 0
      };
      
      queueData.push(newItem);
      await AsyncStorage.setItem('sync_queue', JSON.stringify(queueData));
      setQueueLength(queueData.length);
    } catch (error) {
      console.error('Error adding to queue:', error);
    }
  };

  const triggerSync = async () => {
    if (isSyncing) return;
    
    setIsSyncing(true);
    try {
      // Simulate sync process
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Clear queue after successful sync
      await AsyncStorage.setItem('sync_queue', JSON.stringify([]));
      setQueueLength(0);
    } catch (error) {
      console.error('Sync error:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const value: OfflineContextType = {
    isOnline,
    isSyncing,
    queueLength,
    addToQueue,
    triggerSync
  };

  return (
    <SyncContext.Provider value={value}>
      {children}
    </SyncContext.Provider>
  );
}