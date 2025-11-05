import React from 'react';
import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useBackgroundMusic } from '../src/hooks/useBackgroundMusic';

// IMPORTANT: add the audio asset at assets/audio/mexican-dice-game.mp3
const music = require('../assets/audio/mexican-dice-game.mp3');

export default function RulesScreen() {
  const router = useRouter();
  const {
    isLoaded,
    isPlaying,
    isMuted,
    volume,
    toggle,
    mute,
    unmute,
    setVolume,
  } = useBackgroundMusic({
    source: music,
    startPaused: true,
    loop: true,
    initialVolume: 0.4,
    storageKey: 'rules_sound_allowed',
  });

  const volumePercent = Math.round(volume * 100);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mexican Dice — Rules</Text>

      <View style={styles.musicSection}>
        <Text style={styles.statusLabel}>
          {isLoaded ? (isPlaying ? 'Music: Playing' : 'Music: Paused') : 'Loading music...'}
        </Text>

        <View style={styles.buttonRow}>
          <Pressable
            onPress={toggle}
            style={({ pressed }) => [
              styles.button,
              isPlaying ? styles.playingButton : styles.playButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonText}>{isPlaying ? 'Pause' : 'Play'}</Text>
          </Pressable>
          <Pressable
            onPress={isMuted ? unmute : mute}
            style={({ pressed }) => [
              styles.button,
              styles.mutedButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonText}>{isMuted ? 'Unmute' : 'Mute'}</Text>
          </Pressable>
        </View>

        <View style={styles.volumeRow}>
          <Pressable
            onPress={() => setVolume(Math.max(0, volume - 0.1))}
            style={({ pressed }) => [
              styles.volumeButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonText}>– Vol</Text>
          </Pressable>
          <Text style={styles.volumeLabel}>Vol: {volumePercent}%</Text>
          <Pressable
            onPress={() => setVolume(Math.min(1, volume + 0.1))}
            style={({ pressed }) => [
              styles.volumeButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonText}>+ Vol</Text>
          </Pressable>
        </View>

        {Platform.OS === 'web' && !isPlaying && (
          <Text style={styles.helperNote}>Tap “Play” once to enable audio in your browser.</Text>
        )}
      </View>

      <View style={styles.rulesCard}>
        <Text style={styles.body}>
          Roll two dice, read higher-first (3 and 5 → 53). Claim your roll (truth or bluff). The next player
          must beat it or call bluff.
        </Text>
        <Text style={styles.body}>
          Specials: 21 “Mexican 🌮” (highest, next must roll 21 or lose 2 points), 31 “Reverse” (sends challenge back),
          41 “Social” (must be shown; resets round).
        </Text>
        <Text style={styles.body}>
          Calling: truthful claim → caller loses 1; bluff → liar loses 1 (Mexican 🌮 penalties are 2). Everyone starts
          with 5 points; hit 0 and you lose.
        </Text>
      </View>

      <View
        style={{
          marginTop: 'auto',
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 24,
        }}
      >
        <Pressable
          onPress={() => router.push('/game')}
          style={({ pressed }) => ({
            backgroundColor: pressed ? '#0a472a' : '#105c35',
            borderWidth: 3,
            borderColor: '#e0b50c',
            paddingVertical: 14,
            paddingHorizontal: 30,
            borderRadius: 999,
            shadowColor: '#e0b50c',
            shadowOpacity: pressed ? 0.4 : 0.7,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 0 },
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <Text
            style={{
              color: '#fff',
              fontWeight: '900',
              fontSize: 20,
              letterSpacing: 0.5,
              textShadowColor: '#000',
              textShadowRadius: 3,
              textAlign: 'center',
            }}
          >
            Get it now?!
            {'\n'}
            Start Playing!!!
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B3A26',
    paddingHorizontal: 20,
    paddingTop: 32,
    paddingBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 18,
  },
  musicSection: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 20,
    alignItems: 'center',
    marginBottom: 24,
  },
  statusLabel: {
    color: '#E6FFE6',
    fontSize: 14,
    marginBottom: 14,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  button: {
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginHorizontal: 6,
  },
  playButton: {
    backgroundColor: '#0d6efd',
  },
  playingButton: {
    backgroundColor: '#198754',
  },
  mutedButton: {
    backgroundColor: '#6c757d',
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  volumeButton: {
    backgroundColor: '#343a40',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginHorizontal: 6,
  },
  volumeLabel: {
    color: '#E6FFE6',
    fontWeight: '600',
    minWidth: 90,
    textAlign: 'center',
  },
  helperNote: {
    marginTop: 6,
    fontSize: 12,
    color: '#C9F0D6',
  },
  rulesCard: {
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderRadius: 18,
    padding: 18,
    rowGap: 12,
  },
  body: {
    fontSize: 15,
    color: '#E6FFE6',
    lineHeight: 22,
  },
});
