import { createContext, useContext, useState, useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SyncContextType {
  isOnline: boolean;
  isSyncing: boolean;
  pendingItems: number;
  lastSync: Date | null;
  manualSync: () => Promise<void>;
}

const SyncContext = createContext<SyncContextType>({} as SyncContextType);

export function useOffline() {
  const context = useContext(SyncContext);
  
  // Fallback for when hook is used outside provider
  if (!context) {
    return {
      isOnline: true,
      isSyncing: false,
      pendingItems: 0,
      lastSync: null,
      manualSync: async () => {}
    };
  }
  
  return context;
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingItems, setPendingItems] = useState(0);

  useEffect(() => {
    // Network connectivity listener
    const unsubscribeNetInfo = NetInfo.addEventListener(state => {
      const online = state.isConnected ?? false;
      setIsOnline(online);
      
      // Auto-sync when coming online (if items pending)
      if (online && pendingItems > 0 && !isSyncing) {
        handleAutoSync();
      }
    });

    // Load initial pending items count
    loadPendingItemsCount();

    // Periodic check for pending items
    const interval = setInterval(() => {
      updatePendingItemsCount();
    }, 15000); // Check every 15 seconds

    return () => {
      unsubscribeNetInfo();
      clearInterval(interval);
    };
  }, []);

  const loadPendingItemsCount = async () => {
    try {
      const countStr = await AsyncStorage.getItem('pending_items_count');
      const count = countStr ? parseInt(countStr) : 0;
      setPendingItems(count);
    } catch (error) {
      console.error('Error loading pending items count:', error);
    }
  };

  const updatePendingItemsCount = async () => {
    try {
      // Simulate checking local database for pending items
      // In real app, this would query your local SQLite/AsyncStorage
      const mockCount = Math.floor(Math.random() * 5); // Remove this in production
      setPendingItems(mockCount);
      await AsyncStorage.setItem('pending_items_count', mockCount.toString());
    } catch (error) {
      console.error('Error updating pending items count:', error);
    }
  };

  const handleAutoSync = async () => {
    if (isSyncing) return;
    
    setIsSyncing(true);
    try {
      // Simulate sync process
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Clear pending items after successful sync
      setPendingItems(0);
      await AsyncStorage.setItem('pending_items_count', '0');
      
      console.log('Auto-sync completed successfully');
    } catch (error) {
      console.error('Auto-sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const manualSync = async () => {
    if (!isOnline || isSyncing) return;
    
    setIsSyncing(true);
    try {
      // Simulate manual sync process
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Clear pending items
      setPendingItems(0);
      await AsyncStorage.setItem('pending_items_count', '0');
      
      console.log('Manual sync completed successfully');
    } catch (error) {
      console.error('Manual sync failed:', error);
      throw error;
    } finally {
      setIsSyncing(false);
    }
  };

  const value: SyncContextType = {
    isOnline,
    isSyncing,
    pendingItems,
    lastSync: new Date(),
    manualSync
  };

  return (
    <SyncContext.Provider value={value}>
      {children}
    </SyncContext.Provider>
  );
}