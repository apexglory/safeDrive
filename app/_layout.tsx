import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { APIProvider } from '@/stores/api-store';
import { SensorProvider } from '@/stores/sensor-store';

export const unstable_settings = {
  anchor: '(tabs)',
};

// Custom dark theme matching our app style
const SafeDriveDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0f2027',
    card: '#0f2027',
    border: 'rgba(255, 255, 255, 0.1)',
    primary: '#4facfe',
  },
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SensorProvider>
      <APIProvider>
        <ThemeProvider value={colorScheme === 'dark' ? SafeDriveDarkTheme : DefaultTheme}>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          </Stack>
          <StatusBar style="light" />
        </ThemeProvider>
      </APIProvider>
    </SensorProvider>
  );
}
