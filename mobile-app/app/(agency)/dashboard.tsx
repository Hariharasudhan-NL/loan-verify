// Agency Dashboard - Officer dashboard for review management
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import { useRouter } from 'expo-router';
import { getSubmissions, Submission } from '../../db/database';
import { useAuth } from '../../hooks/useAuth';
import { useOffline } from '../../hooks/useOffline';
import { Ionicons } from '@expo/vector-icons';

export default function AgencyDashboard() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { user } = useAuth();
  const { isOnline } = useOffline();
  const router = useRouter();

  useEffect(() => {
    loadSubmissions();
  }, []);

  const loadSubmissions = async () => {
    try {
      setLoading(true);
      const data = await getSubmissions(); // All submissions for agency
      setSubmissions(data);
    } catch (error) {
      console.error('Error loading submissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSubmissions();
    setRefreshing(false);
  };

  const getStats = () => {
    const pendingReview = submissions.filter(s => s.synced && s.officer_approved === undefined).length;
    const approved = submissions.filter(s => s.officer_approved === true).length;
    const rejected = submissions.filter(s => s.officer_approved === false).length;
    const total = submissions.length;

    return { pendingReview, approved, rejected, total };
  };

  const stats = getStats();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Officer Dashboard</Text>
        <Text style={styles.subtitle}>Welcome back, {user?.name}</Text>
      </View>

      {/* Stats Overview */}
      <View style={styles.statsGrid}>
        <TouchableOpacity 
          style={[styles.statCard, styles.pendingCard]}
          onPress={() => router.push('/(agency)/review')}
        >
          <Ionicons name="time" size={32} color="#f59e0b" />
          <Text style={styles.statNumber}>{stats.pendingReview}</Text>
          <Text style={styles.statLabel}>Pending Review</Text>
        </TouchableOpacity>

        <View style={[styles.statCard, styles.approvedCard]}>
          <Ionicons name="checkmark-circle" size={32} color="#10b981" />
          <Text style={styles.statNumber}>{stats.approved}</Text>
          <Text style={styles.statLabel}>Approved</Text>
        </View>

        <View style={[styles.statCard, styles.rejectedCard]}>
          <Ionicons name="close-circle" size={32} color="#ef4444" />
          <Text style={styles.statNumber}>{stats.rejected}</Text>
          <Text style={styles.statLabel}>Rejected</Text>
        </View>

        <View style={[styles.statCard, styles.totalCard]}>
          <Ionicons name="document-text" size={32} color="#3b82f6" />
          <Text style={styles.statNumber}>{stats.total}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.actionsSection}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        
        <View style={styles.actionsGrid}>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => router.push('/(agency)/review')}
          >
            <Ionicons name="search" size={24} color="#007AFF" />
            <Text style={styles.actionButtonText}>Review Submissions</Text>
            <Text style={styles.actionDescription}>
              {stats.pendingReview} items waiting
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => router.push('/(agency)/beneficiaries')}
          >
            <Ionicons name="people" size={24} color="#007AFF" />
            <Text style={styles.actionButtonText}>Beneficiaries</Text>
            <Text style={styles.actionDescription}>
              Manage beneficiary accounts
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => router.push('/(agency)/analytics')}
          >
            <Ionicons name="bar-chart" size={24} color="#007AFF" />
            <Text style={styles.actionButtonText}>Analytics</Text>
            <Text style={styles.actionDescription}>
              View reports & insights
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => Alert.alert('Export', 'Export functionality')}
          >
            <Ionicons name="download" size={24} color="#007AFF" />
            <Text style={styles.actionButtonText}>Export Data</Text>
            <Text style={styles.actionDescription}>
              Download submission reports
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Recent Activity */}
      <View style={styles.activitySection}>
        <Text style={styles.sectionTitle}>Recent Activity</Text>
        
        {submissions.slice(0, 5).map((submission) => (
          <TouchableOpacity 
            key={submission.id}
            style={styles.activityItem}
            onPress={() => router.push(`/modal/submission-details?id=${submission.id}`)}
          >
            <View style={[
              styles.statusDot,
              { backgroundColor: submission.officer_approved === true ? '#10b981' : 
                               submission.officer_approved === false ? '#ef4444' : '#f59e0b' }
            ]} />
            
            <View style={styles.activityContent}>
              <Text style={styles.activityAsset}>{submission.asset_type}</Text>
              <Text style={styles.activityPhone}>{submission.phone_number}</Text>
              <Text style={styles.activityTime}>
                {new Date(submission.timestamp).toLocaleDateString()}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
          </TouchableOpacity>
        ))}

        {submissions.length === 0 && (
          <View style={styles.emptyActivity}>
            <Text style={styles.emptyActivityText}>No submissions yet</Text>
          </View>
        )}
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
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  header: {
    padding: 20,
    backgroundColor: 'white',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  pendingCard: {
    borderTopWidth: 4,
    borderTopColor: '#f59e0b',
  },
  approvedCard: {
    borderTopWidth: 4,
    borderTopColor: '#10b981',
  },
  rejectedCard: {
    borderTopWidth: 4,
    borderTopColor: '#ef4444',
  },
  totalCard: {
    borderTopWidth: 4,
    borderTopColor: '#3b82f6',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginVertical: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  actionsSection: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionButton: {
    width: '48%',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginTop: 8,
    marginBottom: 4,
  },
  actionDescription: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 16,
  },
  activitySection: {
    padding: 16,
    marginBottom: 20,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityAsset: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  activityPhone: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 2,
  },
  activityTime: {
    fontSize: 11,
    color: '#94a3b8',
  },
  emptyActivity: {
    padding: 20,
    alignItems: 'center',
  },
  emptyActivityText: {
    color: '#64748b',
    fontSize: 14,
  },
});