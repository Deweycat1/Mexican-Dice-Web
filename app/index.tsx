import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mexican 🌮 Dice</Text>
      <Text style={styles.subtitle}>Ready to roll?</Text>

      <Link href="/game" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Quick Play</Text>
        </Pressable>
      </Link>

      <Link href="/rules" asChild>
        <Pressable style={[styles.button, { backgroundColor: '#0FA958' }]}>
          <Text style={styles.buttonText}>Rules</Text>
        </Pressable>
      </Link>

      <Link href="/settings" asChild>
        <Pressable style={[styles.button, { backgroundColor: '#333' }]}>
          <Text style={styles.buttonText}>Settings</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B3A26', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: '#fff', marginBottom: 6 },
  subtitle: { fontSize: 15, color: '#E6FFE6', marginBottom: 20 },
  button: { backgroundColor: '#C21807', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 24, marginVertical: 6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
