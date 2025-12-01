// Enhanced Sync Service with AsyncStorage
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { AssetSubmission } from '../types/submission';
import { API_BASE_URL } from '../constants/apiEndpoints';
import { addToSyncQueue, removeFromSyncQueue, getSyncQueue, updateSubmissionStatus } from '../db/database';

class SyncService {
  private isSyncing = false;
  private syncInterval: NodeJS.Timeout | null = null;

  async queueSubmission(submission: AssetSubmission): Promise<void> {
    try {
      await addToSyncQueue({
        type: 'SUBMISSION',
        data: submission,
        action: 'CREATE'
      });
      console.log('Submission queued for sync');
    } catch (error) {
      console.error('Error queuing submission:', error);
      throw error;
    }
  }

  async processSyncQueue(): Promise<{ success: number; failed: number }> {
    if (this.isSyncing) {
      console.log('Sync already in progress');
      return { success: 0, failed: 0 };
    }

    const networkState = await NetInfo.fetch();
    if (!networkState.isConnected) {
      console.log('No network connection, skipping sync');
      return { success: 0, failed: 0 };
    }

    this.isSyncing = true;
    let successCount = 0;
    let failedCount = 0;

    try {
      const queue = await getSyncQueue();
      console.log(`Processing ${queue.length} items from sync queue`);

      for (const item of queue) {
        try {
          await this.processQueueItem(item);
          await removeFromSyncQueue(item.id);
          successCount++;
        } catch (error) {
          console.error(`Failed to process item ${item.id}:`, error);
          failedCount++;
          // Item remains in queue for retry
        }
      }

      console.log(`Sync completed: ${successCount} success, ${failedCount} failed`);
      return { success: successCount, failed: failedCount };
    } catch (error) {
      console.error('Sync process failed:', error);
      return { success: successCount, failed: failedCount };
    } finally {
      this.isSyncing = false;
    }
  }

  private async processQueueItem(item: any): Promise<void> {
    switch (item.type) {
      case 'SUBMISSION':
        await this.syncSubmission(item.data);
        break;
      case 'UPDATE_STATUS':
        await this.syncStatusUpdate(item.data);
        break;
      default:
        console.warn('Unknown queue item type:', item.type);
    }
  }

  private async syncSubmission(submission: AssetSubmission): Promise<void> {
    try {
      // Simulate API call - replace with actual backend integration
      console.log('Syncing submission:', submission.id);
      
      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
      
      // Simulate random success/failure for demo
      if (Math.random() > 0.2) { // 80% success rate for demo
        // Mark as synced in local database
        await updateSubmissionStatus(submission.id, { synced: true });
        console.log('Submission synced successfully:', submission.id);
      } else {
        throw new Error('Simulated sync failure');
      }
    } catch (error) {
      console.error('Submission sync failed:', error);
      throw error;
    }
  }

  private async syncStatusUpdate(updateData: any): Promise<void> {
    try {
      // Simulate status update sync
      console.log('Syncing status update:', updateData);
      await new Promise(resolve => setTimeout(resolve, 500));
      console.log('Status update synced successfully');
    } catch (error) {
      console.error('Status update sync failed:', error);
      throw error;
    }
  }

  async getPendingCount(): Promise<number> {
    const queue = await getSyncQueue();
    return queue.length;
  }

  async clearQueue(): Promise<void> {
    try {
      await AsyncStorage.removeItem('loan_verify_sync_queue');
      console.log('Sync queue cleared');
    } catch (error) {
      console.error('Error clearing sync queue:', error);
      throw error;
    }
  }

  startAutoSync(interval: number = 30000): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(async () => {
      const queue = await this.getPendingCount();
      if (queue > 0) {
        console.log('Auto-sync triggered, pending items:', queue);
        await this.processSyncQueue();
      }
    }, interval);
  }

  stopAutoSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }
}

export const syncService = new SyncService();