// Analytics Screen - Reports and insights for agency officers
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity
} from 'react-native';
import { useRouter } from 'expo-router';
import { getSubmissions, Submission } from '../../db/database';
import { Ionicons } from '@expo/vector-icons';

interface AnalyticsData {
  totalSubmissions: number;
  approvedSubmissions: number;
  rejectedSubmissions: number;
  pendingReview: number;
  averageApprovalRate: number;
  submissionsByAssetType: { [key: string]: number };
  submissionsByDate: { [key: string]: number };
  topBeneficiaries: Array<{ phone: string; count: number; approved: number }>;
}

export default function AnalyticsScreen() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');

  const router = useRouter();

  useEffect(() => {
    loadAnalytics();
  }, [timeRange]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const submissions = await getSubmissions();
      const filteredSubmissions = filterSubmissionsByTimeRange(submissions);
      const analyticsData = calculateAnalytics(filteredSubmissions);
      setAnalytics(analyticsData);
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterSubmissionsByTimeRange = (submissions: Submission[]): Submission[] => {
    const now = new Date();
    let startDate = new Date();

    switch (timeRange) {
      case '7d':
        startDate.setDate(now.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(now.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(now.getDate() - 90);
        break;
      case 'all':
        return submissions;
    }

    return submissions.filter(sub => new Date(sub.timestamp) >= startDate);
  };

  const calculateAnalytics = (submissions: Submission[]): AnalyticsData => {
    const totalSubmissions = submissions.length;
    const approvedSubmissions = submissions.filter(s => s.officer_approved === true).length;
    const rejectedSubmissions = submissions.filter(s => s.officer_approved === false).length;
    const pendingReview = submissions.filter(s => s.synced && s.officer_approved === undefined).length;
    
    const averageApprovalRate = totalSubmissions > 0 ? (approvedSubmissions / totalSubmissions) * 100 : 0;

    // Group by asset type
    const submissionsByAssetType: { [key: string]: number } = {};
    submissions.forEach(sub => {
      submissionsByAssetType[sub.asset_type] = (submissionsByAssetType[sub.asset_type] || 0) + 1;
    });

    // Group by date (last 30 days)
    const submissionsByDate: { [key: string]: number } = {};
    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - i);
      return date.toISOString().split('T')[0];
    }).reverse();

    last30Days.forEach(date => {
      submissionsByDate[date] = submissions.filter(sub => 
        sub.timestamp.split('T')[0] === date
      ).length;
    });

    // Top beneficiaries
    const beneficiaryMap = new Map<string, { count: number; approved: number }>();
    submissions.forEach(sub => {
      const existing = beneficiaryMap.get(sub.phone_number);
      if (existing) {
        existing.count++;
        if (sub.officer_approved === true) existing.approved++;
      } else {
        beneficiaryMap.set(sub.phone_number, {
          count: 1,
          approved: sub.officer_approved === true ? 1 : 0
        });
      }
    });

    const topBeneficiaries = Array.from(beneficiaryMap.entries())
      .map(([phone, data]) => ({ phone, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      totalSubmissions,
      approvedSubmissions,
      rejectedSubmissions,
      pendingReview,
      averageApprovalRate,
      submissionsByAssetType,
      submissionsByDate,
      topBeneficiaries
    };
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAnalytics();
    setRefreshing(false);
  };

  const getAssetTypeColor = (index: number) => {
    const colors = ['#007AFF', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
    return colors[index % colors.length];
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading analytics...</Text>
      </View>
    );
  }

  if (!analytics) {
    return (
      <View style={styles.errorContainer}>
        <Text>No analytics data available</Text>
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
        <Text style={styles.title}>Analytics & Reports</Text>
        <Text style={styles.subtitle}>
          Insights and performance metrics
        </Text>
      </View>

      {/* Time Range Selector */}
      <View style={styles.timeRangeContainer}>
        {(['7d', '30d', '90d', 'all'] as const).map((range) => (
          <TouchableOpacity
            key={range}
            style={[
              styles.timeRangeButton,
              timeRange === range && styles.timeRangeButtonActive
            ]}
            onPress={() => setTimeRange(range)}
          >
            <Text style={[
              styles.timeRangeText,
              timeRange === range && styles.timeRangeTextActive
            ]}>
              {range === '7d' ? '7D' : range === '30d' ? '30D' : range === '90d' ? '90D' : 'All'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Key Metrics */}
      <View style={styles.metricsGrid}>
        <View style={[styles.metricCard, styles.totalCard]}>
          <Ionicons name="document-text" size={24} color="#007AFF" />
          <Text style={styles.metricNumber}>{analytics.totalSubmissions}</Text>
          <Text style={styles.metricLabel}>Total Submissions</Text>
        </View>

        <View style={[styles.metricCard, styles.approvedCard]}>
          <Ionicons name="checkmark-circle" size={24} color="#10b981" />
          <Text style={styles.metricNumber}>{analytics.approvedSubmissions}</Text>
          <Text style={styles.metricLabel}>Approved</Text>
        </View>

        <View style={[styles.metricCard, styles.pendingCard]}>
          <Ionicons name="time" size={24} color="#f59e0b" />
          <Text style={styles.metricNumber}>{analytics.pendingReview}</Text>
          <Text style={styles.metricLabel}>Pending Review</Text>
        </View>

        <View style={[styles.metricCard, styles.rateCard]}>
          <Ionicons name="trending-up" size={24} color="#8b5cf6" />
          <Text style={styles.metricNumber}>{analytics.averageApprovalRate.toFixed(1)}%</Text>
          <Text style={styles.metricLabel}>Approval Rate</Text>
        </View>
      </View>

      {/* Asset Type Distribution */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Submissions by Asset Type</Text>
        <View style={styles.assetTypeList}>
          {Object.entries(analytics.submissionsByAssetType)
            .sort(([,a], [,b]) => b - a)
            .map(([assetType, count], index) => (
              <View key={assetType} style={styles.assetTypeItem}>
                <View style={styles.assetTypeHeader}>
                  <View style={styles.assetTypeInfo}>
                    <View 
                      style={[
                        styles.assetTypeColor,
                        { backgroundColor: getAssetTypeColor(index) }
                      ]} 
                    />
                    <Text style={styles.assetTypeName}>{assetType}</Text>
                  </View>
                  <Text style={styles.assetTypeCount}>{count}</Text>
                </View>
                <View style={styles.progressBar}>
                  <View 
                    style={[
                      styles.progressFill,
                      { 
                        width: `${(count / analytics.totalSubmissions) * 100}%`,
                        backgroundColor: getAssetTypeColor(index)
                      }
                    ]} 
                  />
                </View>
              </View>
            ))}
        </View>
      </View>

      {/* Top Beneficiaries */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Top Beneficiaries</Text>
        <View style={styles.beneficiariesList}>
          {analytics.topBeneficiaries.map((beneficiary, index) => (
            <View key={beneficiary.phone} style={styles.beneficiaryItem}>
              <View style={styles.beneficiaryRank}>
                <Text style={styles.rankText}>#{index + 1}</Text>
              </View>
              <View style={styles.beneficiaryInfo}>
                <Text style={styles.beneficiaryPhone}>{beneficiary.phone}</Text>
                <Text style={styles.beneficiaryStats}>
                  {beneficiary.count} submissions • {beneficiary.approved} approved
                </Text>
              </View>
              <View style={styles.approvalRate}>
                <Text style={styles.approvalRateText}>
                  {((beneficiary.approved / beneficiary.count) * 100).toFixed(0)}%
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Quick Stats */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{analytics.rejectedSubmissions}</Text>
            <Text style={styles.statLabel}>Rejected</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {Object.keys(analytics.submissionsByAssetType).length}
            </Text>
            <Text style={styles.statLabel}>Asset Types</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {analytics.topBeneficiaries.length}
            </Text>
            <Text style={styles.statLabel}>Active Beneficiaries</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {Math.max(...Object.values(analytics.submissionsByDate))}
            </Text>
            <Text style={styles.statLabel}>Peak Daily</Text>
          </View>
        </View>
      </View>

      {/* Export Button */}
      <TouchableOpacity style={styles.exportButton}>
        <Ionicons name="download" size={20} color="#007AFF" />
        <Text style={styles.exportButtonText}>Export Report</Text>
      </TouchableOpacity>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  header: {
    padding: 20,
    backgroundColor: 'white',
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
  timeRangeContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  timeRangeButton: {
    flex: 1,
    paddingVertical: 8,
    marginHorizontal: 4,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  timeRangeButtonActive: {
    backgroundColor: '#007AFF',
  },
  timeRangeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  timeRangeTextActive: {
    color: 'white',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  metricCard: {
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
  totalCard: {
    borderTopWidth: 4,
    borderTopColor: '#007AFF',
  },
  approvedCard: {
    borderTopWidth: 4,
    borderTopColor: '#10b981',
  },
  pendingCard: {
    borderTopWidth: 4,
    borderTopColor: '#f59e0b',
  },
  rateCard: {
    borderTopWidth: 4,
    borderTopColor: '#8b5cf6',
  },
  metricNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginVertical: 8,
  },
  metricLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  section: {
    backgroundColor: 'white',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  assetTypeList: {
    gap: 12,
  },
  assetTypeItem: {
    marginBottom: 8,
  },
  assetTypeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  assetTypeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  assetTypeColor: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  assetTypeName: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '500',
  },
  assetTypeCount: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#f1f5f9',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  beneficiariesList: {
    gap: 12,
  },
  beneficiaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
  },
  beneficiaryRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  beneficiaryInfo: {
    flex: 1,
  },
  beneficiaryPhone: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  beneficiaryStats: {
    fontSize: 12,
    color: '#64748b',
  },
  approvalRate: {
    backgroundColor: '#10b981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  approvalRateText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statItem: {
    width: '48%',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    gap: 8,
  },
  exportButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
});