// app/_layout.tsx (Simplified version)
import { Stack } from 'expo-router';
import { AuthProvider } from '../hooks/useAuth';
import { OfflineProvider } from '../hooks/useOffline';

export default function RootLayout() {
  return (
    <AuthProvider>
      <OfflineProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="login" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(agency)" />
        </Stack>
      </OfflineProvider>
    </AuthProvider>
  );
}