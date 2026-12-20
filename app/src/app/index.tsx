import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { checkHealth, type HealthStatus } from '../lib/health';

// Placeholder screen. Real screens and design are up to the app owner.
export default function Home() {
  const [status, setStatus] = useState<HealthStatus>('checking');

  useEffect(() => {
    let active = true;
    checkHealth().then((result) => {
      if (active) setStatus(result);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text>Quittie: Split the bill. Stay quitt.</Text>
      <Text>Backend: {status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
