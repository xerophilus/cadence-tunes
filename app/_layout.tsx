import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useAppStore } from '../src/state/store';

export default function RootLayout() {
  const init = useAppStore((s) => s.init);

  useEffect(() => {
    void init();
  }, [init]);

  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: '#0b0b0f' }, headerTintColor: '#fff' }}>
      <Stack.Screen name="index" options={{ title: 'CadenceTunes' }} />
      <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
    </Stack>
  );
}
