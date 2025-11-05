// app/_layout.tsx
import 'react-native-reanimated';
import 'react-native-gesture-handler';
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#0B3A26' },
        headerTintColor: '#fff',
        contentStyle: { backgroundColor: '#0B3A26' },
      }}
    />
  );
}
