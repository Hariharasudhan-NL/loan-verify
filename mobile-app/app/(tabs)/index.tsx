// Beneficiary Dashboard - Main screen for loan beneficiaries with asset verification
import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  Button, 
  FlatList, 
  Alert, 
  StyleSheet, 
  TextInput,
  Modal,
  ScrollView,
  Image,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { useOffline } from '../../hooks/useOffline';
import { useCamera } from '../../hooks/useCamera';
import { useLocation } from '../../hooks/useLocation';
import { useAI } from '../../services/aiValidationService';
import { syncService } from '../../services/syncServices';
import { 
  saveSubmission, 
  getSubmissions, 
  deleteSubmission, 
  getCurrentUser,
  getStats,
  Submission,
  User 
} from '../../db/database';
import { validatePhone, validateLoanAmount, validateAssetType, formatCurrency } from '../../utils/validation';

export default function BeneficiaryDashboard() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [aiProcessing, setAiProcessing] = useState(false);
  
  const [formData, setFormData] = useState({
    phoneNumber: '',
    assetType: '',
    loanAmount: '',
    description: ''
  });

  const router = useRouter();
  const { user: authUser, isLoading: authLoading } = useAuth();
  const { isOnline, manualSync, pendingItems } = useOffline();
  const { capturePhoto, cameraRef } = useCamera();
  const { getCurrentLocation, getAddressFromCoords } = useLocation();
  const { validateAsset, extractTextFromImage } = useAI();

  useEffect(() => {
    loadUserAndData();
  }, [authUser]);

  const loadUserAndData = async () => {
    if (authUser) {
      setUser(authUser);
      await loadSubmissions();
      await loadStats();
    } else {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      
      if (!currentUser) {
        router.replace('/login');
        return;
      }
      
      await loadSubmissions();
      await loadStats();
    }
  };

  const loadSubmissions = async () => {
    try {
      const data = await getSubmissions(user?.phone);
      setSubmissions(data || []);
    } catch (error) {
      console.error('Error loading submissions:', error);
      setSubmissions([]);
    }
  };

  const loadStats = async () => {
    try {
      const statsData = await getStats(user?.phone);
      setStats(statsData || { total: 0, pending: 0, synced: 0 });
    } catch (error) {
      console.error('Error loading stats:', error);
      setStats({ total: 0, pending: 0, synced: 0 });
    }
  };

  const handleCaptureAsset = async () => {
    try {
      // Capture photo first
      const submission = await capturePhoto();
      
      if (!submission) {
        Alert.alert('Error', 'Failed to capture photo');
        return;
      }

      // Show form to collect additional data
      setFormData({
        phoneNumber: user?.phone || '',
        assetType: '',
        loanAmount: '',
        description: ''
      });
      setModalVisible(true);

      // Store the captured submission temporarily
      (global as any).tempSubmission = submission;

    } catch (error) {
      console.error('Error capturing asset:', error);
      Alert.alert('Error', 'Failed to capture asset');
    }
  };

  const handleFormSubmit = async () => {
    if (!formData.assetType) {
      Alert.alert('Missing Information', 'Please fill in asset type');
      return;
    }

    if (!validateAssetType(formData.assetType)) {
      Alert.alert('Invalid Asset', 'Please enter a valid asset type (e.g., Tractor, Livestock, Equipment)');
      return;
    }

    if (formData.loanAmount && !validateLoanAmount(formData.loanAmount)) {
      Alert.alert('Invalid Amount', 'Please enter a valid loan amount');
      return;
    }

    try {
      const tempSubmission = (global as any).tempSubmission;
      
      if (!tempSubmission) {
        Alert.alert('Error', 'No captured data found. Please try again.');
        return;
      }

      // Start AI validation
      setAiProcessing(true);
      const aiResult = await validateAsset(tempSubmission);
      
      const newSubmission: Omit<Submission, 'id'> = {
        user_phone: user?.phone || '',
        phone_number: formData.phoneNumber,
        asset_type: formData.assetType,
        loan_amount: formData.loanAmount ? parseFloat(formData.loanAmount) : undefined,
        description: formData.description,
        latitude: tempSubmission.latitude,
        longitude: tempSubmission.longitude,
        timestamp: tempSubmission.timestamp,
        image_uri: tempSubmission.imageUri,
        synced: false,
        ai_verified: aiResult.isValid,
        ai_confidence: aiResult.confidence,
        ai_flags: aiResult.flags,
        officer_approved: undefined,
        status: aiResult.isValid ? 'pending_review' : 'ai_rejected',
        created_at: new Date().toISOString()
      };

      await saveSubmission(newSubmission);
      await loadSubmissions();
      await loadStats();
      
      setModalVisible(false);
      setAiProcessing(false);
      
      Alert.alert(
        aiResult.isValid ? 'Success!' : 'Review Needed',
        aiResult.isValid 
          ? 'Asset verification submitted for officer review!'
          : `AI validation flagged issues: ${aiResult.flags.join(', ')}`
      );
      
      // Clear temp data
      (global as any).tempSubmission = null;
      
    } catch (error) {
      console.error('Error saving submission:', error);
      setAiProcessing(false);
      Alert.alert('Error', 'Failed to save submission');
    }
  };

  const handleSync = async () => {
    if (!isOnline) {
      Alert.alert('Offline', 'Cannot sync while offline. Please check your internet connection.');
      return;
    }

    setSyncLoading(true);
    try {
      await manualSync();
      await loadSubmissions();
      await loadStats();
      
      Alert.alert('Sync Complete', 'Your data has been synchronized successfully!');
    } catch (error) {
      console.error('Sync error:', error);
      Alert.alert('Sync Failed', 'Failed to synchronize data. Please try again.');
    } finally {
      setSyncLoading(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      'Delete Submission',
      'Are you sure you want to delete this submission?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive', 
          onPress: async () => {
            await deleteSubmission(id);
            await loadSubmissions();
            await loadStats();
          } 
        },
      ]
    );
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSubmissions();
    await loadStats();
    setRefreshing(false);
  };

  const getStatusColor = (submission: Submission) => {
    if (submission.officer_approved === true) return '#34C759';
    if (submission.officer_approved === false) return '#FF3B30';
    if (submission.ai_verified === false) return '#FF9500';
    return '#007AFF';
  };

  const getStatusText = (submission: Submission) => {
    if (submission.officer_approved === true) return 'Approved';
    if (submission.officer_approved === false) return 'Rejected';
    if (submission.ai_verified === false) return 'Needs Review';
    if (submission.synced) return 'Under Review';
    return 'Pending Sync';
  };

  const renderSubmissionItem = ({ item }: { item: Submission }) => (
    <TouchableOpacity 
      style={[
        styles.submissionItem,
        { borderLeftColor: getStatusColor(item) }
      ]}
      onPress={() => {
        // Navigate to submission details
        router.push(`/modal/submission-details?id=${item.id}`);
      }}
    >
      <View style={styles.submissionHeader}>
        <Text style={styles.assetType}>{item.asset_type}</Text>
        <View style={styles.statusContainer}>
          <Text style={[styles.statusText, { color: getStatusColor(item) }]}>
            {getStatusText(item)}
          </Text>
          {item.ai_confidence && (
            <Text style={styles.aiConfidence}>
              AI: {(item.ai_confidence * 100).toFixed(0)}%
            </Text>
          )}
        </View>
      </View>
      
      <Text style={styles.phoneNumber}>📱 {item.phone_number}</Text>
      <Text style={styles.location}>
        📍 {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
      </Text>
      <Text style={styles.timestamp}>
        🕒 {new Date(item.timestamp).toLocaleString()}
      </Text>
      
      {item.loan_amount && (
        <Text style={styles.loanAmount}>💰 {formatCurrency(item.loan_amount)}</Text>
      )}
      
      {item.description && (
        <Text style={styles.description}>📝 {item.description}</Text>
      )}

      {item.image_uri && (
        <Image 
          source={{ uri: item.image_uri }} 
          style={styles.thumbnail}
          resizeMode="cover"
        />
      )}

      {item.ai_flags && item.ai_flags.length > 0 && (
        <View style={styles.flagsContainer}>
          <Text style={styles.flagsTitle}>AI Flags:</Text>
          {item.ai_flags.map((flag, index) => (
            <Text key={index} style={styles.flagText}>• {flag}</Text>
          ))}
        </View>
      )}

      <View style={styles.actionButtons}>
        {!item.synced && (
          <Button
            title="Delete"
            onPress={() => handleDelete(item.id)}
            color="#FF3B30"
          />
        )}
      </View>
    </TouchableOpacity>
  );

  if (authLoading || !user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading your dashboard...</Text>
      </View>
    );
  }

  const pendingSyncCount = submissions.filter(s => !s.synced).length;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>🏦 Loan Asset Verifier</Text>
          <Text style={styles.subtitle}>
            Welcome back, {user.name}
          </Text>
        </View>
        <TouchableOpacity 
          style={styles.profileButton}
          onPress={() => router.push('/profile')}
        >
          <Text style={styles.profileText}>👤</Text>
        </TouchableOpacity>
      </View>

      {/* Statistics */}
      {stats && (
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.total || 0}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.pending || 0}</Text>
            <Text style={styles.statLabel}>Pending Sync</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.synced || 0}</Text>
            <Text style={styles.statLabel}>Synced</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.approved || 0}</Text>
            <Text style={styles.statLabel}>Approved</Text>
          </View>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={styles.primaryButton}
          onPress={handleCaptureAsset}
        >
          <Text style={styles.primaryButtonText}>📸 Capture Asset</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.secondaryButton, (!isOnline || pendingSyncCount === 0) && styles.disabledButton]}
          onPress={handleSync}
          disabled={!isOnline || pendingSyncCount === 0 || syncLoading}
        >
          <Text style={styles.secondaryButtonText}>
            {syncLoading ? "🔄 Syncing..." : `🔄 Sync (${pendingSyncCount})`}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Submissions List */}
      <Text style={styles.sectionTitle}>
        My Submissions ({submissions.length})
      </Text>

      {submissions.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateEmoji}>📷</Text>
          <Text style={styles.emptyStateTitle}>No submissions yet</Text>
          <Text style={styles.emptyStateText}>
            Start by capturing your first asset to verify your loan utilization
          </Text>
          <TouchableOpacity 
            style={styles.emptyStateButton}
            onPress={handleCaptureAsset}
          >
            <Text style={styles.emptyStateButtonText}>Capture Your First Asset</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={submissions}
          keyExtractor={(item) => item.id}
          renderItem={renderSubmissionItem}
          style={styles.list}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh}
              colors={['#007AFF']}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Submission Form Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Asset Details</Text>
            <TouchableOpacity 
              onPress={() => setModalVisible(false)}
              style={styles.closeButton}
            >
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.modalContent}>
            {(global as any).tempSubmission?.imageUri && (
              <Image 
                source={{ uri: (global as any).tempSubmission.imageUri }} 
                style={styles.capturedImage}
                resizeMode="cover"
              />
            )}
            
            <TextInput
              placeholder="Asset Type * (e.g., Tractor, Livestock, Equipment)"
              value={formData.assetType}
              onChangeText={(text) => setFormData(prev => ({ ...prev, assetType: text }))}
              style={styles.input}
              autoCapitalize="words"
            />
            
            <TextInput
              placeholder="Loan Amount (₹)"
              value={formData.loanAmount}
              onChangeText={(text) => setFormData(prev => ({ ...prev, loanAmount: text }))}
              style={styles.input}
              keyboardType="numeric"
            />
            
            <TextInput
              placeholder="Description (Optional)"
              value={formData.description}
              onChangeText={(text) => setFormData(prev => ({ ...prev, description: text }))}
              style={[styles.input, styles.textArea]}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            <View style={styles.modalInfo}>
              <Text style={styles.modalInfoText}>
                📍 Location: {(global as any).tempSubmission?.latitude?.toFixed(4)}, {(global as any).tempSubmission?.longitude?.toFixed(4)}
              </Text>
              <Text style={styles.modalInfoText}>
                🕒 Time: {new Date().toLocaleString()}
              </Text>
            </View>
          </ScrollView>
          
          <View style={styles.modalButtons}>
            <TouchableOpacity 
              style={[styles.modalButton, styles.cancelButton]}
              onPress={() => {
                setModalVisible(false);
                (global as any).tempSubmission = null;
              }}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.modalButton, styles.submitButton, !formData.assetType && styles.disabledButton]}
              onPress={handleFormSubmit}
              disabled={!formData.assetType || aiProcessing}
            >
              {aiProcessing ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitButtonText}>
                  Submit for Verification
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingTop: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  profileButton: {
    padding: 8,
    backgroundColor: '#fff',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  profileText: {
    fontSize: 20,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    fontWeight: '500',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  primaryButton: {
    flex: 2,
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#34C759',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#ccc',
    shadowOpacity: 0,
    elevation: 0,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  list: {
    flex: 1,
  },
  submissionItem: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  submissionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  assetType: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  statusText: {
    fontWeight: '600',
    fontSize: 12,
    marginBottom: 2,
  },
  aiConfidence: {
    fontSize: 10,
    color: '#666',
    fontWeight: '500',
  },
  phoneNumber: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  location: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  loanAmount: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginBottom: 8,
  },
  flagsContainer: {
    backgroundColor: '#FFF3CD',
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#FFC107',
  },
  flagsTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#856404',
    marginBottom: 4,
  },
  flagText: {
    fontSize: 11,
    color: '#856404',
    lineHeight: 14,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyStateEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 24,
  },
  emptyStateButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  emptyStateButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'white',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  closeButtonText: {
    fontSize: 20,
    color: '#666',
    fontWeight: 'bold',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  capturedImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  modalInfo: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  modalInfoText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  modalButtons: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e5e5',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#007AFF',
  },
  submitButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});