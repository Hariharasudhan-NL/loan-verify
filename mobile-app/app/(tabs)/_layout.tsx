// Beneficiary Tabs Layout - Bottom navigation for loan beneficiaries with enhanced features
import { Tabs, useRouter } from "expo-router";
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from "../../hooks/useAuth";
import { useOffline } from "../../hooks/useOffline";
import { useEffect } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import OfflineIndicator from "../../components/common/OfflineIndicator";

export default function TabsLayout() {
  const { user, isLoading } = useAuth();
  const { pendingItems } = useOffline();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
    
    // Redirect agency users to agency dashboard
    if (!isLoading && user?.role === 'agency') {
      router.replace('/(agency)/dashboard');
    }
  }, [user, isLoading]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading your dashboard...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color="#007AFF" />
        <Text style={styles.redirectText}>Redirecting to login...</Text>
      </View>
    );
  }

  // Get tab badge count for pending sync items
  const getUploadBadge = () => {
    return pendingItems > 0 ? pendingItems.toString() : undefined;
  };

  return (
    <>
      <OfflineIndicator />
      <Tabs
        screenOptions={{
          tabBarStyle: {
            backgroundColor: '#fff',
            borderTopColor: '#e5e5e5',
            height: 60,
            paddingBottom: 8,
            paddingTop: 8,
          },
          tabBarActiveTintColor: '#007AFF',
          tabBarInactiveTintColor: '#8e8e93',
          headerShown: true,
          headerStyle: {
            backgroundColor: '#007AFF',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
            fontSize: 18,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Dashboard",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home-outline" size={size} color={color} />
            ),
            headerTitle: "Loan Dashboard",
          }}
        />
        <Tabs.Screen
          name="upload"
          options={{
            title: "Upload Asset",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="camera-outline" size={size} color={color} />
            ),
            tabBarBadge: getUploadBadge(),
            tabBarBadgeStyle: styles.badgeStyle,
            headerTitle: "Upload Asset Proof",
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            title: "History",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="time-outline" size={size} color={color} />
            ),
            headerTitle: "Submission History",
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: "Profile",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-outline" size={size} color={color} />
            ),
            headerTitle: "My Profile",
          }}
        />
      </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  redirectText: {
    marginTop: 12,
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  badgeStyle: {
    backgroundColor: '#FF3B30',
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
  },
});