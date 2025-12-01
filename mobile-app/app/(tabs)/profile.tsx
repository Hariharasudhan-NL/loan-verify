// Profile Screen - User profile and settings for loan verification app
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Alert,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Linking,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCurrentUser, logoutUser, getStats, clearAllSubmissions, User } from '../../db/database';
import { useAuth } from '../../hooks/useAuth';
import { useOffline } from '../../hooks/useOffline';
import { syncService } from '../../services/syncServices';

export default function ProfileScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [autoSync, setAutoSync] = useState(true);
  const [syncProgress, setSyncProgress] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const router = useRouter();
  const { logout, user: authUser } = useAuth();
  const { isOnline, pendingItems, lastSync, manualSync } = useOffline();

  useEffect(() => {
    loadUserData();
    loadSettings();
  }, [authUser]);

  const loadSettings = async () => {
    try {
      const autoSyncPref = await AsyncStorage.getItem('autoSync');
      setAutoSync(autoSyncPref !== 'false');
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const loadUserData = async () => {
    try {
      setLoading(true);
      let currentUser = authUser;
      
      if (!currentUser) {
        currentUser = await getCurrentUser();
      }
      
      setUser(currentUser);
      
      if (currentUser) {
        const userStats = await getStats(currentUser.phone);
        setStats(userStats || { total: 0, pending: 0, synced: 0, approved: 0, rejected: 0 });
      } else {
        router.replace('/login');
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      Alert.alert('Error', 'Failed to load profile data');
    } finally {
      setLoading(false);
    }
  };

  const handleManualSync = async () => {
    if (!isOnline) {
      Alert.alert('Offline', 'Cannot sync while offline. Please check your internet connection.');
      return;
    }

    setIsSyncing(true);
    setSyncProgress(0);
    
    try {
      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setSyncProgress(prev => {
          if (prev >= 80) {
            clearInterval(progressInterval);
            return 80;
          }
          return prev + 10;
        });
      }, 200);

      await manualSync();
      
      clearInterval(progressInterval);
      setSyncProgress(100);
      
      // Refresh data after sync
      await loadUserData();
      
      setTimeout(() => {
        setSyncProgress(0);
        Alert.alert('Success', 'Data synchronized successfully!');
      }, 500);
      
    } catch (error) {
      console.error('Sync error:', error);
      Alert.alert('Sync Failed', 'Failed to synchronize data. Please try again.');
      setSyncProgress(0);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Logout', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await logoutUser();
              logout();
              router.replace('/login');
            } catch (error) {
              console.error('Logout error:', error);
              Alert.alert('Error', 'Failed to logout properly');
            }
          } 
        },
      ]
    );
  };

  const handleClearData = async () => {
    Alert.alert(
      'Clear All Data',
      'This will permanently delete all your submissions and offline data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Clear All Data', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await clearAllSubmissions();
              await loadUserData();
              Alert.alert('Success', 'All submission data has been cleared');
            } catch (error) {
              console.error('Clear data error:', error);
              Alert.alert('Error', 'Failed to clear data');
            }
          } 
        },
      ]
    );
  };

  const handleToggleAutoSync = async (value: boolean) => {
    setAutoSync(value);
    try {
      await AsyncStorage.setItem('autoSync', value.toString());
    } catch (error) {
      console.error('Error saving auto-sync setting:', error);
    }
  };

  const handleContactSupport = () => {
    Linking.openURL('tel:+911234567890').catch(() => {
      Alert.alert('Error', 'Cannot open phone app');
    });
  };

  const handleViewTutorial = () => {
    Alert.alert(
      'App Tutorial',
      'Learn how to use Loan Verifier:\n\n1. 📸 Capture assets with camera\n2. 📍 Automatic GPS tagging\n3. 🤖 AI validation\n4. 🔄 Offline sync\n5. ✅ Officer approval',
      [{ text: 'Got it!' }]
    );
  };

  const handleViewPrivacy = () => {
    Alert.alert('Privacy Policy', 'Your data is secure and only used for loan verification purposes.');
  };

  const handleViewTerms = () => {
    Alert.alert('Terms of Service', 'Use this app responsibly for legitimate loan verification purposes.');
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadUserData();
    setRefreshing(false);
  };

  const getSyncStatusText = () => {
    if (!isOnline) return 'Offline - Working locally';
    if (isSyncing) return 'Syncing your data...';
    if (pendingItems > 0) return `${pendingItems} items pending sync`;
    return 'All data synced';
  };

  const getLastSyncText = () => {
    if (!lastSync) return 'Never synced';
    return `Last sync: ${lastSync.toLocaleTimeString()}`;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading your profile...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Text>No user data found</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadUserData}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>My Profile</Text>
        <View style={[styles.statusIndicator, isOnline ? styles.online : styles.offline]}>
          <Text style={styles.statusText}>
            {isOnline ? '🟢 Online' : '🔴 Offline'}
          </Text>
        </View>
      </View>

      {/* User Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {user.name?.charAt(0)?.toUpperCase() || 'U'}
          </Text>
        </View>
        
        <Text style={styles.userName}>{user.name || 'User'}</Text>
        <Text style={styles.userPhone}>📱 {user.phone}</Text>
        <Text style={styles.userRole}>
          {user.role === 'agency' ? '👨‍💼 State Agency Officer' : '👤 Loan Beneficiary'}
        </Text>
        
        {user.loan_amount && (
          <Text style={styles.loanInfo}>
            💰 Loan: ₹{user.loan_amount?.toLocaleString()}
            {user.loan_purpose && ` - ${user.loan_purpose}`}
          </Text>
        )}
        
        <Text style={styles.memberSince}>
          Member since: {new Date(user.created_at).toLocaleDateString()}
        </Text>
      </View>

      {/* Sync Status */}
      <View style={styles.syncSection}>
        <View style={styles.syncHeader}>
          <Text style={styles.syncTitle}>Data Synchronization</Text>
          {syncProgress > 0 && syncProgress < 100 && (
            <Text style={styles.syncProgress}>{syncProgress}%</Text>
          )}
        </View>
        
        <Text style={styles.syncStatusText}>{getSyncStatusText()}</Text>
        <Text style={styles.lastSyncText}>{getLastSyncText()}</Text>
        
        {syncProgress > 0 ? (
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${syncProgress}%` }]} />
          </View>
        ) : (
          <TouchableOpacity 
            style={[styles.syncButton, (!isOnline || pendingItems === 0) && styles.syncButtonDisabled]} 
            onPress={handleManualSync}
            disabled={!isOnline || pendingItems === 0 || isSyncing}
          >
            {isSyncing ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.syncButtonText}>
                {isOnline ? `🔄 Sync Now (${pendingItems})` : '🔴 Offline'}
              </Text>
            )}
          </TouchableOpacity>
        )}
        
        <View style={styles.syncSetting}>
          <View>
            <Text style={styles.syncSettingText}>Auto-sync when online</Text>
            <Text style={styles.syncSettingDescription}>
              Automatically sync data when internet is available
            </Text>
          </View>
          <Switch
            value={autoSync}
            onValueChange={handleToggleAutoSync}
            trackColor={{ false: '#767577', true: '#81b0ff' }}
            thumbColor={autoSync ? '#007AFF' : '#f4f3f4'}
          />
        </View>
      </View>

      {/* Statistics */}
      <View style={styles.statsSection}>
        <Text style={styles.sectionTitle}>Verification Statistics</Text>
        
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats?.total || 0}</Text>
            <Text style={styles.statLabel}>Total Submissions</Text>
          </View>
          
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats?.pending || 0}</Text>
            <Text style={styles.statLabel}>Pending Sync</Text>
          </View>
          
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats?.synced || 0}</Text>
            <Text style={styles.statLabel}>Synced</Text>
          </View>
          
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats?.approved || 0}</Text>
            <Text style={styles.statLabel}>Approved</Text>
          </View>

          {user.role === 'agency' && (
            <>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{stats?.rejected || 0}</Text>
                <Text style={styles.statLabel}>Rejected</Text>
              </View>
              
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{stats?.pending_review || 0}</Text>
                <Text style={styles.statLabel}>For Review</Text>
              </View>
            </>
          )}
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.actionsSection}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        
        <TouchableOpacity style={styles.actionButton} onPress={handleViewTutorial}>
          <Text style={styles.actionButtonText}>📚 App Tutorial</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={handleContactSupport}>
          <Text style={styles.actionButtonText}>📞 Contact Support</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={handleViewPrivacy}>
          <Text style={styles.actionButtonText}>🔒 Privacy Policy</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={handleViewTerms}>
          <Text style={styles.actionButtonText}>📄 Terms of Service</Text>
        </TouchableOpacity>
      </View>

      {/* Data Management */}
      {user.role === 'beneficiary' && (
        <View style={styles.dataSection}>
          <Text style={styles.sectionTitle}>Data Management</Text>
          
          <TouchableOpacity style={[styles.actionButton, styles.dangerButton]} onPress={handleClearData}>
            <Text style={[styles.actionButtonText, styles.dangerText]}>
              🗑️ Clear All My Data
            </Text>
          </TouchableOpacity>
          
          <Text style={styles.dataWarning}>
            This will permanently delete all your submissions and cannot be undone.
          </Text>
        </View>
      )}

      {/* Account Actions */}
      <View style={styles.accountSection}>
        <Text style={styles.sectionTitle}>Account</Text>
        
        <TouchableOpacity style={[styles.actionButton, styles.logoutButton]} onPress={handleLogout}>
          <Text style={[styles.actionButtonText, styles.logoutText]}>🚪 Logout</Text>
        </TouchableOpacity>
      </View>

      {/* App Information */}
      <View style={styles.infoSection}>
        <Text style={styles.sectionTitle}>About Loan Verifier</Text>
        
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Loan Asset Verifier v1.0.0</Text>
          <Text style={styles.infoDescription}>
            Secure loan utilization tracking with AI-powered asset verification and geo-tagged documentation.
          </Text>
          
          <View style={styles.featuresList}>
            <Text style={styles.feature}>📍 Geo-tagged asset verification</Text>
            <Text style={styles.feature}>📷 Photo documentation</Text>
            <Text style={styles.feature}>🤖 AI-powered validation</Text>
            <Text style={styles.feature}>⚡ Offline data collection</Text>
            <Text style={styles.feature}>🔄 Real-time synchronization</Text>
            <Text style={styles.feature}>✅ Officer approval workflow</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  retryButton: {
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  statusIndicator: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  online: {
    backgroundColor: '#dcfce7',
  },
  offline: {
    backgroundColor: '#fecaca',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#166534',
  },
  profileCard: {
    backgroundColor: 'white',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarText: {
    color: 'white',
    fontSize: 32,
    fontWeight: 'bold',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
    textAlign: 'center',
  },
  userPhone: {
    fontSize: 16,
    color: '#64748b',
    marginBottom: 4,
  },
  userRole: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
    marginBottom: 8,
  },
  loanInfo: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '500',
    marginBottom: 8,
    textAlign: 'center',
  },
  memberSince: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
  },
  syncSection: {
    backgroundColor: 'white',
    margin: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  syncHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  syncTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
  },
  syncProgress: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
  },
  syncStatusText: {
    fontSize: 14,
    color: '#475569',
    marginBottom: 4,
  },
  lastSyncText: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 16,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 3,
  },
  syncButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  syncButtonDisabled: {
    backgroundColor: '#cbd5e1',
    shadowOpacity: 0,
    elevation: 0,
  },
  syncButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  syncSetting: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  syncSettingText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
  syncSettingDescription: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  statsSection: {
    margin: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    width: '48%',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    fontWeight: '500',
  },
  actionsSection: {
    margin: 16,
  },
  dataSection: {
    margin: 16,
  },
  accountSection: {
    margin: 16,
  },
  actionButton: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  dangerButton: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  dangerText: {
    color: '#dc2626',
  },
  logoutButton: {
    backgroundColor: '#dc2626',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  logoutText: {
    color: 'white',
  },
  dataWarning: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    fontStyle: 'italic',
  },
  infoSection: {
    margin: 16,
    marginBottom: 32,
  },
  infoCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 8,
  },
  infoDescription: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 16,
  },
  featuresList: {
    marginLeft: 4,
  },
  feature: {
    fontSize: 14,
    color: '#475569',
    marginBottom: 6,
    lineHeight: 20,
  },
});