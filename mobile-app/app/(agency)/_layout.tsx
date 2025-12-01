// Agency Layout - Stack navigation for agency officers with enhanced features
import { Stack, useRouter } from "expo-router";
import { useAuth } from "../../hooks/useAuth";
import { useOffline } from "../../hooks/useOffline";
import { useEffect } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from "react-native";
import { Ionicons } from '@expo/vector-icons';
import OfflineIndicator from "../../components/common/OfflineIndicator";

export default function AgencyLayout() {
  const { user, isLoading, logout } = useAuth();
  const { isOnline, pendingItems } = useOffline();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
    
    // Redirect beneficiaries to tabs
    if (!isLoading && user?.role === 'beneficiary') {
      router.replace('/(tabs)');
    }
  }, [user, isLoading]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading Agency Dashboard...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Redirecting to login...</Text>
      </View>
    );
  }

  const getHeaderTitle = (routeName: string) => {
    const baseTitle = {
      dashboard: 'Agency Dashboard',
      review: 'Review Submissions',
      beneficiaries: 'Beneficiary Management',
      analytics: 'Analytics & Reports'
    }[routeName] || 'Agency Portal';

    // Add pending items indicator for review screen
    if (routeName === 'review' && pendingItems > 0) {
      return `${baseTitle} (${pendingItems})`;
    }

    return baseTitle;
  };

  return (
    <>
      <OfflineIndicator />
      <Stack
        screenOptions={({ route }) => ({
          headerStyle: {
            backgroundColor: '#007AFF',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
            fontSize: 18,
          },
          headerRight: () => (
            <View style={styles.headerRight}>
              {/* Network status indicator */}
              <View style={[styles.statusDot, isOnline ? styles.onlineDot : styles.offlineDot]} />
              
              {/* Logout button */}
              <TouchableOpacity 
                onPress={logout} 
                style={styles.logoutButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="log-out-outline" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          ),
          headerLeft: () => (
            <TouchableOpacity 
              onPress={() => router.back()} 
              style={styles.backButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </TouchableOpacity>
          ),
        })}
      >
        <Stack.Screen 
          name="dashboard" 
          options={{ 
            title: getHeaderTitle('dashboard'),
            headerLeft: () => null, // Remove back button on dashboard
          }} 
        />
        <Stack.Screen 
          name="review" 
          options={{ 
            title: getHeaderTitle('review'),
          }} 
        />
        <Stack.Screen 
          name="beneficiaries" 
          options={{ 
            title: getHeaderTitle('beneficiaries'),
          }} 
        />
        <Stack.Screen 
          name="analytics" 
          options={{ 
            title: getHeaderTitle('analytics'),
          }} 
        />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  onlineDot: {
    backgroundColor: '#4CAF50',
  },
  offlineDot: {
    backgroundColor: '#FF6B6B',
  },
  logoutButton: {
    padding: 4,
  },
  backButton: {
    padding: 4,
    marginLeft: 8,
  },
});