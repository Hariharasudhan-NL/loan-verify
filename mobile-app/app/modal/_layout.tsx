import { Stack } from "expo-router";

export default function ModalLayout() {
  return (
    <Stack
      screenOptions={{
        presentation: 'modal',
        headerShown: true,
        headerStyle: {
          backgroundColor: '#007AFF',
        },
        headerTintColor: '#fff',
      }}
    >
      <Stack.Screen 
        name="camera" 
        options={{ title: 'Capture Asset' }} 
      />
      <Stack.Screen 
        name="submission-details" 
        options={{ title: 'Submission Details' }} 
      />
    </Stack>
  );
}