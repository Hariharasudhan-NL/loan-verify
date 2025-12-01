// History Screen - View submission history and management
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
  RefreshControl
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { getSubmissions, deleteSubmission, Submission } from '../../db/database';
import { useAuth } from '../../hooks/useAuth';
import { useOffline } from '../../hooks/useOffline';
import { Ionicons } from '@expo/vector-icons';

export default function HistoryScreen() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'synced' | 'approved' | 'rejected'>('all');
  
  const { user } = useAuth();
  const { isOnline } = useOffline();
  const router = useRouter();

  useFocusEffect(
    React.useCallback(() => {
      loadSubmissions();
    }, [])
  );

  const loadSubmissions = async () => {
    try {
      setLoading(true);
      const data = await getSubmissions(user?.phone);
      setSubmissions(data);
    } catch (error) {
      console.error('Error loading submissions:', error);
      Alert.alert('Error', 'Failed to load submissions');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSubmissions();
    setRefreshing(false);
  };

  const handleDeleteSubmission = (id: string) => {
    Alert.alert(
      'Delete Submission',
      'Are you sure you want to delete this submission?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSubmission(id);
              await loadSubmissions();
              Alert.alert('Success', 'Submission deleted');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete submission');
            }
          }
        }
      ]
    );
  };

  const handleViewDetails = (submission: Submission) => {
    router.push(`/modal/submission-details?id=${submission.id}`);
  };

  const getFilteredSubmissions = () => {
    switch (filter) {
      case 'pending':
        return submissions.filter(s => !s.synced);
      case 'synced':
        return submissions.filter(s => s.synced);
      case 'approved':
        return submissions.filter(s => s.officer_approved === true);
      case 'rejected':
        return submissions.filter(s => s.officer_approved === false);
      default:
        return submissions;
    }
  };

  const getStatusColor = (submission: Submission) => {
    if (submission.officer_approved === true) return '#10b981';
    if (submission.officer_approved === false) return '#ef4444';
    if (!submission.synced) return '#f59e0b';
    if (submission.ai_verified === false) return '#f97316';
    return '#3b82f6';
  };

  const getStatusText = (submission: Submission) => {
    if (submission.officer_approved === true) return 'Approved';
    if (submission.officer_approved === false) return 'Rejected';
    if (!submission.synced) return 'Pending Sync';
    if (submission.ai_verified === false) return 'Needs Review';
    return 'Under Review';
  };

  const renderSubmissionItem = ({ item }: { item: Submission }) => (
    <TouchableOpacity 
      style={styles.submissionItem}
      onPress={() => handleViewDetails(item)}
    >
      <View style={[styles.statusIndicator, { backgroundColor: getStatusColor(item) }]} />
      
      <View style={styles.submissionContent}>
        <View style={styles.submissionHeader}>
          <Text style={styles.assetType}>{item.asset_type}</Text>
          <Text style={[styles.statusText, { color: getStatusColor(item) }]}>
            {getStatusText(item)}
          </Text>
        </View>

        <Text style={styles.timestamp}>
          {new Date(item.timestamp).toLocaleDateString()} • {new Date(item.timestamp).toLocaleTimeString()}
        </Text>

        {item.loan_amount && (
          <Text style={styles.loanAmount}>₹{item.loan_amount.toLocaleString()}</Text>
        )}

        {item.description && (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        )}

        <View style={styles.location}>
          <Ionicons name="location" size={12} color="#666" />
          <Text style={styles.locationText}>
            {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
          </Text>
        </View>

        {item.image_uri && (
          <Image 
            source={{ uri: item.image_uri }} 
            style={styles.thumbnail}
            resizeMode="cover"
          />
        )}

        <View style={styles.actions}>
          {!item.synced && (
            <TouchableOpacity 
              style={styles.deleteButton}
              onPress={() => handleDeleteSubmission(item.id)}
            >
              <Ionicons name="trash" size={16} color="#ef4444" />
              <Text style={styles.deleteButtonText}>Delete</Text>
            </TouchableOpacity>
          )}
          
          <TouchableOpacity 
            style={styles.detailsButton}
            onPress={() => handleViewDetails(item)}
          >
            <Text style={styles.detailsButtonText}>View Details</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading your submissions...</Text>
      </View>
    );
  }

  const filteredSubmissions = getFilteredSubmissions();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Submission History</Text>
        <Text style={styles.subtitle}>
          {submissions.length} total submissions
        </Text>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {(['all', 'pending', 'synced', 'approved', 'rejected'] as const).map((filterType) => (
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
          <Ionicons name="document-text" size={64} color="#cbd5e1" />
          <Text style={styles.emptyStateTitle}>
            {filter === 'all' ? 'No submissions yet' : `No ${filter} submissions`}
          </Text>
          <Text style={styles.emptyStateText}>
            {filter === 'all' 
              ? 'Start by capturing your first asset for verification'
              : `You don't have any ${filter} submissions`
            }
          </Text>
          {filter === 'all' && (
            <TouchableOpacity 
              style={styles.captureButton}
              onPress={() => router.push('/modal/camera')}
            >
              <Text style={styles.captureButtonText}>📸 Capture First Asset</Text>
            </TouchableOpacity>
          )}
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
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationText: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 4,
  },
  thumbnail: {
    width: 60,
    height: 60,
    borderRadius: 6,
    marginBottom: 8,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
  },
  deleteButtonText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  detailsButton: {
    backgroundColor: '#f1f5f9',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  detailsButtonText: {
    color: '#475569',
    fontSize: 12,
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
    marginBottom: 24,
  },
  captureButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  captureButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});