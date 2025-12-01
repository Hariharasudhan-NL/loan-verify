// Agency Review Screen - Review and approve/reject submissions
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  Alert,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  ScrollView
} from 'react-native';
import { useRouter } from 'expo-router';
import { getSubmissions, updateSubmissionStatus, Submission } from '../../db/database';
import { useAuth } from '../../hooks/useAuth';
import { useOffline } from '../../hooks/useOffline';
import { Ionicons } from '@expo/vector-icons';

export default function ReviewScreen() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');

  const { user } = useAuth();
  const { isOnline } = useOffline();
  const router = useRouter();

  useEffect(() => {
    loadSubmissions();
  }, []);

  useEffect(() => {
    filterSubmissions();
  }, [submissions, filter]);

  const loadSubmissions = async () => {
    try {
      setLoading(true);
      const data = await getSubmissions();
      setSubmissions(data);
    } catch (error) {
      console.error('Error loading submissions:', error);
      Alert.alert('Error', 'Failed to load submissions');
    } finally {
      setLoading(false);
    }
  };

  const filterSubmissions = () => {
    let filtered = submissions;
    
    switch (filter) {
      case 'pending':
        filtered = submissions.filter(s => s.synced && s.officer_approved === undefined);
        break;
      case 'approved':
        filtered = submissions.filter(s => s.officer_approved === true);
        break;
      case 'rejected':
        filtered = submissions.filter(s => s.officer_approved === false);
        break;
      default:
        filtered = submissions;
    }
    
    setFilteredSubmissions(filtered);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSubmissions();
    setRefreshing(false);
  };

  const handleApprove = async (submission: Submission) => {
    Alert.alert(
      'Approve Submission',
      `Approve this ${submission.asset_type} submission from ${submission.phone_number}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Approve', 
          onPress: async () => {
            try {
              await updateSubmissionStatus(submission.id, { 
                officer_approved: true,
                status: 'approved'
              });
              await loadSubmissions();
              setDetailModalVisible(false);
              Alert.alert('Approved', 'Submission has been approved');
            } catch (error) {
              Alert.alert('Error', 'Failed to approve submission');
            }
          }
        }
      ]
    );
  };

  const handleReject = async (submission: Submission) => {
    Alert.alert(
      'Reject Submission',
      `Reject this ${submission.asset_type} submission from ${submission.phone_number}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Reject', 
          style: 'destructive',
          onPress: async () => {
            try {
              await updateSubmissionStatus(submission.id, { 
                officer_approved: false,
                status: 'rejected'
              });
              await loadSubmissions();
              setDetailModalVisible(false);
              Alert.alert('Rejected', 'Submission has been rejected');
            } catch (error) {
              Alert.alert('Error', 'Failed to reject submission');
            }
          }
        }
      ]
    );
  };

  const openSubmissionDetails = (submission: Submission) => {
    setSelectedSubmission(submission);
    setDetailModalVisible(true);
  };

  const getStatusColor = (submission: Submission) => {
    if (submission.officer_approved === true) return '#10b981';
    if (submission.officer_approved === false) return '#ef4444';
    if (submission.ai_verified === false) return '#f59e0b';
    return '#3b82f6';
  };

  const getStatusText = (submission: Submission) => {
    if (submission.officer_approved === true) return 'Approved';
    if (submission.officer_approved === false) return 'Rejected';
    if (submission.ai_verified === false) return 'AI Flagged';
    return 'Pending Review';
  };

  const renderSubmissionItem = ({ item }: { item: Submission }) => (
    <TouchableOpacity 
      style={styles.submissionItem}
      onPress={() => openSubmissionDetails(item)}
    >
      <View style={[styles.statusIndicator, { backgroundColor: getStatusColor(item) }]} />
      
      <View style={styles.submissionContent}>
        <View style={styles.submissionHeader}>
          <Text style={styles.assetType}>{item.asset_type}</Text>
          <Text style={[styles.statusText, { color: getStatusColor(item) }]}>
            {getStatusText(item)}
          </Text>
        </View>

        <Text style={styles.phoneNumber}>📱 {item.phone_number}</Text>
        
        <Text style={styles.timestamp}>
          {new Date(item.timestamp).toLocaleDateString()} • {new Date(item.timestamp).toLocaleTimeString()}
        </Text>

        {item.loan_amount && (
          <Text style={styles.loanAmount}>💰 ₹{item.loan_amount.toLocaleString()}</Text>
        )}

        {item.description && (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        )}

        {item.image_uri && (
          <Image 
            source={{ uri: item.image_uri }} 
            style={styles.thumbnail}
            resizeMode="cover"
          />
        )}

        {item.ai_flags && item.ai_flags.length > 0 && (
          <View style={styles.aiFlags}>
            <Text style={styles.aiFlagsTitle}>AI Flags:</Text>
            <Text style={styles.aiFlagsText} numberOfLines={2}>
              {item.ai_flags.join(', ')}
            </Text>
          </View>
        )}

        {item.officer_approved === undefined && (
          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={[styles.actionButton, styles.approveButton]}
              onPress={() => handleApprove(item)}
            >
              <Ionicons name="checkmark" size={16} color="#fff" />
              <Text style={styles.approveButtonText}>Approve</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionButton, styles.rejectButton]}
              onPress={() => handleReject(item)}
            >
              <Ionicons name="close" size={16} color="#fff" />
              <Text style={styles.rejectButtonText}>Reject</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading submissions...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Review Submissions</Text>
        <Text style={styles.subtitle}>
          {filteredSubmissions.length} {filter} submissions
        </Text>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {(['all', 'pending', 'approved', 'rejected'] as const).map((filterType) => (
          <TouchableOpacity
            key={filterType}
            style={[
              styles.filterButton,
              filter === filterType && styles.filterButtonActive
            ]}
            onPress={() => setFilter(filterType)}
          >
            <Text style={[
              styles.filterButtonText,
              filter === filterType && styles.filterButtonTextActive
            ]}>
              {filterType.charAt(0).toUpperCase() + filterType.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Submissions List */}
      {filteredSubmissions.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="checkmark-done" size={64} color="#cbd5e1" />
          <Text style={styles.emptyStateTitle}>
            {filter === 'pending' ? 'No pending reviews' : `No ${filter} submissions`}
          </Text>
          <Text style={styles.emptyStateText}>
            {filter === 'pending' 
              ? 'All submissions have been reviewed'
              : `No submissions match the ${filter} filter`
            }
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredSubmissions}
          keyExtractor={(item) => item.id}
          renderItem={renderSubmissionItem}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Submission Detail Modal */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        {selectedSubmission && (
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Submission Details</Text>
              <TouchableOpacity 
                style={styles.closeButton}
                onPress={() => setDetailModalVisible(false)}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              {/* Image */}
              {selectedSubmission.image_uri && (
                <Image 
                  source={{ uri: selectedSubmission.image_uri }} 
                  style={styles.detailImage}
                  resizeMode="cover"
                />
              )}

              {/* Basic Info */}
              <View style={styles.detailSection}>
                <Text style={styles.detailSectionTitle}>Asset Information</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Asset Type:</Text>
                  <Text style={styles.detailValue}>{selectedSubmission.asset_type}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Phone Number:</Text>
                  <Text style={styles.detailValue}>{selectedSubmission.phone_number}</Text>
                </View>
                {selectedSubmission.loan_amount && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Loan Amount:</Text>
                    <Text style={styles.detailValue}>₹{selectedSubmission.loan_amount.toLocaleString()}</Text>
                  </View>
                )}
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Submission Time:</Text>
                  <Text style={styles.detailValue}>
                    {new Date(selectedSubmission.timestamp).toLocaleString()}
                  </Text>
                </View>
              </View>

              {/* Location */}
              <View style={styles.detailSection}>
                <Text style={styles.detailSectionTitle}>Location</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Coordinates:</Text>
                  <Text style={styles.detailValue}>
                    {selectedSubmission.latitude.toFixed(6)}, {selectedSubmission.longitude.toFixed(6)}
                  </Text>
                </View>
              </View>

              {/* Description */}
              {selectedSubmission.description && (
                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>Description</Text>
                  <Text style={styles.detailDescription}>
                    {selectedSubmission.description}
                  </Text>
                </View>
              )}

              {/* AI Validation */}
              <View style={styles.detailSection}>
                <Text style={styles.detailSectionTitle}>AI Validation</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Status:</Text>
                  <Text style={[
                    styles.detailValue,
                    { color: selectedSubmission.ai_verified ? '#10b981' : '#ef4444' }
                  ]}>
                    {selectedSubmission.ai_verified ? 'Verified' : 'Flagged'}
                  </Text>
                </View>
                {selectedSubmission.ai_confidence && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Confidence:</Text>
                    <Text style={styles.detailValue}>
                      {(selectedSubmission.ai_confidence * 100).toFixed(1)}%
                    </Text>
                  </View>
                )}
                {selectedSubmission.ai_flags && selectedSubmission.ai_flags.length > 0 && (
                  <View style={styles.aiFlagsDetail}>
                    <Text style={styles.aiFlagsTitle}>AI Flags:</Text>
                    {selectedSubmission.ai_flags.map((flag, index) => (
                      <Text key={index} style={styles.aiFlagItem}>• {flag}</Text>
                    ))}
                  </View>
                )}
              </View>

              {/* Action Buttons */}
              {selectedSubmission.officer_approved === undefined && (
                <View style={styles.modalActions}>
                  <TouchableOpacity 
                    style={[styles.modalActionButton, styles.modalApproveButton]}
                    onPress={() => handleApprove(selectedSubmission)}
                  >
                    <Ionicons name="checkmark" size={20} color="#fff" />
                    <Text style={styles.modalApproveText}>Approve Submission</Text>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={[styles.modalActionButton, styles.modalRejectButton]}
                    onPress={() => handleReject(selectedSubmission)}
                  >
                    <Ionicons name="close" size={20} color="#fff" />
                    <Text style={styles.modalRejectText}>Reject Submission</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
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
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  header: {
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 4,
  },
  filterContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginHorizontal: 4,
    backgroundColor: '#f1f5f9',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    textAlign: 'center',
  },
  filterButtonTextActive: {
    color: 'white',
  },
  listContent: {
    padding: 16,
  },
  submissionItem: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    flexDirection: 'row',
  },
  statusIndicator: {
    width: 4,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  submissionContent: {
    flex: 1,
    padding: 16,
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
    color: '#1e293b',
    flex: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  phoneNumber: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 4,
  },
  timestamp: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 4,
  },
  loanAmount: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '500',
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    color: '#475569',
    marginBottom: 8,
    lineHeight: 18,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: 6,
    marginBottom: 8,
  },
  aiFlags: {
    backgroundColor: '#fef3c7',
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
  },
  aiFlagsTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 4,
  },
  aiFlagsText: {
    fontSize: 11,
    color: '#92400e',
    lineHeight: 14,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 6,
  },
  approveButton: {
    backgroundColor: '#10b981',
  },
  rejectButton: {
    backgroundColor: '#ef4444',
  },
  approveButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  rejectButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#475569',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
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
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  closeButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  detailImage: {
    width: '100%',
    height: 250,
    borderRadius: 12,
    marginBottom: 20,
  },
  detailSection: {
    marginBottom: 24,
  },
  detailSectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  detailDescription: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  aiFlagsDetail: {
    backgroundColor: '#fffbeb',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  aiFlagItem: {
    fontSize: 12,
    color: '#92400e',
    lineHeight: 16,
    marginBottom: 2,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  modalActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  modalApproveButton: {
    backgroundColor: '#10b981',
  },
  modalRejectButton: {
    backgroundColor: '#ef4444',
  },
  modalApproveText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  modalRejectText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});