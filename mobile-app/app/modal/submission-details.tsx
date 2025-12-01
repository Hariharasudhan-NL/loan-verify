// Submission Details Modal - Detailed view of a single submission
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { getSubmissions, updateSubmissionStatus, Submission } from '../../db/database';
import { useAuth } from '../../hooks/useAuth';
import { Ionicons } from '@expo/vector-icons';

export default function SubmissionDetailsModal() {
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    loadSubmission();
  }, [id]);

  const loadSubmission = async () => {
    try {
      setLoading(true);
      const submissions = await getSubmissions();
      const foundSubmission = submissions.find(s => s.id === id);
      setSubmission(foundSubmission || null);
    } catch (error) {
      console.error('Error loading submission:', error);
      Alert.alert('Error', 'Failed to load submission details');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!submission) return;

    Alert.alert(
      'Approve Submission',
      `Approve this ${submission.asset_type} submission?`,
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
              await loadSubmission();
              Alert.alert('Approved', 'Submission has been approved');
            } catch (error) {
              Alert.alert('Error', 'Failed to approve submission');
            }
          }
        }
      ]
    );
  };

  const handleReject = async () => {
    if (!submission) return;

    Alert.alert(
      'Reject Submission',
      `Reject this ${submission.asset_type} submission?`,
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
              await loadSubmission();
              Alert.alert('Rejected', 'Submission has been rejected');
            } catch (error) {
              Alert.alert('Error', 'Failed to reject submission');
            }
          }
        }
      ]
    );
  };

  const openInMaps = () => {
    if (!submission) return;
    
    const url = `https://maps.google.com/?q=${submission.latitude},${submission.longitude}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open maps app');
    });
  };

  const getStatusColor = () => {
    if (!submission) return '#6b7280';
    
    if (submission.officer_approved === true) return '#10b981';
    if (submission.officer_approved === false) return '#ef4444';
    if (!submission.synced) return '#f59e0b';
    if (submission.ai_verified === false) return '#f97316';
    return '#3b82f6';
  };

  const getStatusText = () => {
    if (!submission) return 'Unknown';
    
    if (submission.officer_approved === true) return 'Approved';
    if (submission.officer_approved === false) return 'Rejected';
    if (!submission.synced) return 'Pending Sync';
    if (submission.ai_verified === false) return 'Needs Review';
    return 'Under Review';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading submission details...</Text>
      </View>
    );
  }

  if (!submission) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="warning" size={64} color="#ef4444" />
        <Text style={styles.errorTitle}>Submission Not Found</Text>
        <Text style={styles.errorText}>
          The requested submission could not be found.
        </Text>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Submission Details</Text>
        <View style={styles.statusBadge}>
          <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
          <Text style={styles.statusText}>{getStatusText()}</Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Image Section */}
        {submission.image_uri && (
          <View style={styles.imageSection}>
            <Image 
              source={{ uri: submission.image_uri }} 
              style={styles.image}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Basic Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Asset Information</Text>
          
          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Asset Type</Text>
              <Text style={styles.infoValue}>{submission.asset_type}</Text>
            </View>
            
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Submitted By</Text>
              <Text style={styles.infoValue}>{submission.phone_number}</Text>
            </View>

            {submission.loan_amount && (
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Loan Amount</Text>
                <Text style={[styles.infoValue, styles.amountValue]}>
                  ₹{submission.loan_amount.toLocaleString()}
                </Text>
              </View>
            )}

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Submission Time</Text>
              <Text style={styles.infoValue}>
                {new Date(submission.timestamp).toLocaleString()}
              </Text>
            </View>
          </View>
        </View>

        {/* Location */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location</Text>
          <TouchableOpacity style={styles.locationCard} onPress={openInMaps}>
            <Ionicons name="location" size={20} color="#007AFF" />
            <View style={styles.locationText}>
              <Text style={styles.coordinates}>
                {submission.latitude.toFixed(6)}, {submission.longitude.toFixed(6)}
              </Text>
              <Text style={styles.mapLink}>Tap to open in maps</Text>
            </View>
            <Ionicons name="open" size={16} color="#64748b" />
          </TouchableOpacity>
        </View>

        {/* Description */}
        {submission.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <View style={styles.descriptionCard}>
              <Text style={styles.descriptionText}>{submission.description}</Text>
            </View>
          </View>
        )}

        {/* AI Validation */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI Validation</Text>
          <View style={[
            styles.aiCard,
            submission.ai_verified ? styles.aiVerified : styles.aiFlagged
          ]}>
            <Ionicons 
              name={submission.ai_verified ? "checkmark-circle" : "warning"} 
              size={24} 
              color={submission.ai_verified ? "#10b981" : "#f59e0b"} 
            />
            <View style={styles.aiContent}>
              <Text style={styles.aiStatus}>
                {submission.ai_verified ? 'AI Verified' : 'AI Flagged'}
              </Text>
              {submission.ai_confidence && (
                <Text style={styles.aiConfidence}>
                  Confidence: {(submission.ai_confidence * 100).toFixed(1)}%
                </Text>
              )}
              {submission.ai_flags && submission.ai_flags.length > 0 && (
                <View style={styles.aiFlags}>
                  <Text style={styles.aiFlagsTitle}>Flags:</Text>
                  {submission.ai_flags.map((flag, index) => (
                    <Text key={index} style={styles.aiFlag}>• {flag}</Text>
                  ))}
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Sync Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sync Status</Text>
          <View style={styles.syncCard}>
            <Ionicons 
              name={submission.synced ? "cloud-done" : "cloud-offline"} 
              size={20} 
              color={submission.synced ? "#10b981" : "#64748b"} 
            />
            <Text style={styles.syncText}>
              {submission.synced ? 'Synced with server' : 'Pending sync'}
            </Text>
          </View>
        </View>

        {/* Action Buttons for Agency */}
        {user?.role === 'agency' && submission.officer_approved === undefined && (
          <View style={styles.actionSection}>
            <Text style={styles.sectionTitle}>Review Actions</Text>
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={[styles.actionButton, styles.approveButton]}
                onPress={handleApprove}
              >
                <Ionicons name="checkmark" size={20} color="#fff" />
                <Text style={styles.approveButtonText}>Approve</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.actionButton, styles.rejectButton]}
                onPress={handleReject}
              >
                <Ionicons name="close" size={20} color="#fff" />
                <Text style={styles.rejectButtonText}>Reject</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  backButton: {
    padding: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginLeft: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  imageSection: {
    marginBottom: 24,
  },
  image: {
    width: '100%',
    height: 250,
    borderRadius: 12,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 12,
  },
  infoGrid: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  infoLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  amountValue: {
    color: '#059669',
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  locationText: {
    flex: 1,
    marginLeft: 12,
  },
  coordinates: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
    marginBottom: 2,
  },
  mapLink: {
    fontSize: 12,
    color: '#64748b',
  },
  descriptionCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  descriptionText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  aiCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  aiVerified: {
    borderLeftWidth: 4,
    borderLeftColor: '#10b981',
  },
  aiFlagged: {
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  aiContent: {
    flex: 1,
    marginLeft: 12,
  },
  aiStatus: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 4,
  },
  aiConfidence: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 8,
  },
  aiFlags: {
    marginTop: 4,
  },
  aiFlagsTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 4,
  },
  aiFlag: {
    fontSize: 12,
    color: '#92400e',
    lineHeight: 16,
  },
  syncCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  syncText: {
    fontSize: 14,
    color: '#475569',
    marginLeft: 12,
    fontWeight: '500',
  },
  actionSection: {
    marginBottom: 32,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  approveButton: {
    backgroundColor: '#10b981',
  },
  rejectButton: {
    backgroundColor: '#ef4444',
  },
  approveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  rejectButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});