// Beneficiary Management - Manage beneficiary accounts and view their submissions
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput
} from 'react-native';
import { useRouter } from 'expo-router';
import { getSubmissions, Submission } from '../../db/database';
import { Ionicons } from '@expo/vector-icons';

interface Beneficiary {
  phone: string;
  name: string;
  submissionCount: number;
  lastSubmission?: string;
  approvedCount: number;
  pendingCount: number;
}

export default function BeneficiariesScreen() {
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [filteredBeneficiaries, setFilteredBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const router = useRouter();

  useEffect(() => {
    loadBeneficiaries();
  }, []);

  useEffect(() => {
    filterBeneficiaries();
  }, [beneficiaries, searchQuery]);

  const loadBeneficiaries = async () => {
    try {
      setLoading(true);
      const submissions = await getSubmissions();
      const beneficiaryMap = new Map<string, Beneficiary>();

      submissions.forEach(submission => {
        const existing = beneficiaryMap.get(submission.phone_number);
        
        if (existing) {
          existing.submissionCount++;
          if (submission.officer_approved === true) existing.approvedCount++;
          if (submission.officer_approved === undefined) existing.pendingCount++;
          if (!existing.lastSubmission || submission.timestamp > existing.lastSubmission) {
            existing.lastSubmission = submission.timestamp;
          }
        } else {
          beneficiaryMap.set(submission.phone_number, {
            phone: submission.phone_number,
            name: `Beneficiary ${submission.phone_number}`,
            submissionCount: 1,
            lastSubmission: submission.timestamp,
            approvedCount: submission.officer_approved === true ? 1 : 0,
            pendingCount: submission.officer_approved === undefined ? 1 : 0
          });
        }
      });

      const beneficiaryList = Array.from(beneficiaryMap.values())
        .sort((a, b) => new Date(b.lastSubmission || 0).getTime() - new Date(a.lastSubmission || 0).getTime());

      setBeneficiaries(beneficiaryList);
    } catch (error) {
      console.error('Error loading beneficiaries:', error);
      Alert.alert('Error', 'Failed to load beneficiaries');
    } finally {
      setLoading(false);
    }
  };

  const filterBeneficiaries = () => {
    if (!searchQuery.trim()) {
      setFilteredBeneficiaries(beneficiaries);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = beneficiaries.filter(beneficiary =>
      beneficiary.phone.includes(query) ||
      beneficiary.name.toLowerCase().includes(query)
    );
    
    setFilteredBeneficiaries(filtered);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBeneficiaries();
    setRefreshing(false);
  };

  const viewBeneficiarySubmissions = (beneficiary: Beneficiary) => {
    router.push(`/modal/beneficiary-details?phone=${beneficiary.phone}`);
  };

  const getPerformanceColor = (beneficiary: Beneficiary) => {
    if (beneficiary.submissionCount === 0) return '#6b7280';
    const approvalRate = beneficiary.approvedCount / beneficiary.submissionCount;
    if (approvalRate >= 0.8) return '#10b981';
    if (approvalRate >= 0.5) return '#f59e0b';
    return '#ef4444';
  };

  const getPerformanceText = (beneficiary: Beneficiary) => {
    if (beneficiary.submissionCount === 0) return 'No submissions';
    const approvalRate = (beneficiary.approvedCount / beneficiary.submissionCount) * 100;
    return `${approvalRate.toFixed(0)}% approval`;
  };

  const renderBeneficiaryItem = ({ item }: { item: Beneficiary }) => (
    <TouchableOpacity 
      style={styles.beneficiaryItem}
      onPress={() => viewBeneficiarySubmissions(item)}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {item.name.charAt(0).toUpperCase()}
        </Text>
      </View>

      <View style={styles.beneficiaryInfo}>
        <Text style={styles.beneficiaryName}>{item.name}</Text>
        <Text style={styles.beneficiaryPhone}>📱 {item.phone}</Text>
        
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{item.submissionCount}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{item.approvedCount}</Text>
            <Text style={styles.statLabel}>Approved</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{item.pendingCount}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
        </View>

        {item.lastSubmission && (
          <Text style={styles.lastSubmission}>
            Last: {new Date(item.lastSubmission).toLocaleDateString()}
          </Text>
        )}
      </View>

      <View style={styles.performance}>
        <View style={[
          styles.performanceBadge,
          { backgroundColor: getPerformanceColor(item) }
        ]}>
          <Text style={styles.performanceText}>
            {getPerformanceText(item)}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading beneficiaries...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Beneficiary Management</Text>
        <Text style={styles.subtitle}>
          {beneficiaries.length} total beneficiaries
        </Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#64748b" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by phone or name..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#94a3b8"
        />
      </View>

      {/* Beneficiaries List */}
      {filteredBeneficiaries.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="people" size={64} color="#cbd5e1" />
          <Text style={styles.emptyStateTitle}>
            {searchQuery ? 'No beneficiaries found' : 'No beneficiaries yet'}
          </Text>
          <Text style={styles.emptyStateText}>
            {searchQuery 
              ? 'Try adjusting your search terms'
              : 'Beneficiaries will appear here once they submit verification requests'
            }
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredBeneficiaries}
          keyExtractor={(item) => item.phone}
          renderItem={renderBeneficiaryItem}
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    margin: 16,
    padding: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#1e293b',
  },
  listContent: {
    padding: 16,
  },
  beneficiaryItem: {
    flexDirection: 'row',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  beneficiaryInfo: {
    flex: 1,
  },
  beneficiaryName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 2,
  },
  beneficiaryPhone: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 8,
  },
  stats: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  stat: {
    alignItems: 'center',
    marginRight: 16,
  },
  statNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  lastSubmission: {
    fontSize: 11,
    color: '#94a3b8',
    fontStyle: 'italic',
  },
  performance: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  performanceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
  },
  performanceText: {
    fontSize: 10,
    color: 'white',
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
});