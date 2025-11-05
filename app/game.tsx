// app/game.tsx
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  Pressable,
  View,
} from 'react-native';

import NarrationBanner from '../src/components/NarrationBanner';
import BluffModal from '../src/components/BluffModal';
import Dice from '../src/components/Dice';
import FeltBackground from '../src/components/FeltBackground';
import FireworksOverlay from '../src/components/FireworksOverlay';
import StyledButton from '../src/components/StyledButton';
import ShimmerSweep from '../src/components/ShimmerSweep';
import { isAlwaysClaimable, meetsOrBeats, splitClaim } from '../src/engine/mexican';
import { buildClaimOptions } from '../src/lib/claimOptions';
import { useGameStore } from '../src/state/useGameStore';

// ---------- helpers ----------
function formatClaim(value: number | null | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  if (value === 21) return '21 (Mexican 🌮)';
  if (value === 31) return '31 (Reverse)';
  if (value === 41) return '41 (Social)';
  const hi = Math.floor(value / 10);
  const lo = value % 10;
  return `${hi}${lo}`;
}
function formatRoll(value: number | null | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  const [hi, lo] = splitClaim(value);
  return `${hi}${lo}`;
}
function facesFromRoll(value: number | null | undefined): readonly [number | null, number | null] {
  if (typeof value !== 'number' || Number.isNaN(value)) return [null, null] as const;
  const [hi, lo] = splitClaim(value);
  return [hi, lo] as const;
}
// ------------------------------

export default function Game() {
  const router = useRouter();
  const [claimPickerOpen, setClaimPickerOpen] = useState(false);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [bannerHeight, setBannerHeight] = useState(0);
  const [showFireworks, setShowFireworks] = useState(false);

  const {
    playerScore,
    cpuScore,
    lastClaim,
    turn,
    lastPlayerRoll,
    lastCpuRoll,
    isRolling,
    isBusy,
    turnLock,
    playerRoll,
    playerClaim,
    callBluff,
    newGame,
    buildBanner,
    message,
    gameOver,
    mustBluff,
    mexicanFlashNonce,
  } = useGameStore();

  const narration = (buildBanner?.() || message || '').trim();
  const lastClaimValue = lastClaim ?? null;

  const claimText = useMemo(() => {
    const claimPart = formatClaim(lastClaimValue);
    const rollPart = formatRoll(lastPlayerRoll);
    return `Current claim: ${claimPart} | Your roll: ${rollPart}`;
  }, [lastClaimValue, lastPlayerRoll]);

  const [playerHi, playerLo] = facesFromRoll(lastPlayerRoll);
  const [cpuHi, cpuLo] = facesFromRoll(lastCpuRoll);
  const rolling = rollingAnim || isRolling;

  const isGameOver = gameOver !== null;
  const controlsDisabled = isGameOver || turn !== 'player' || isBusy || turnLock;
  const showCpuThinking = turn !== 'player' && !isGameOver;
  const hasRolled = turn === 'player' && lastPlayerRoll !== null;
  const rolledValue = hasRolled ? lastPlayerRoll : null;
  const rolledCanClaim =
    hasRolled &&
    rolledValue !== null &&
    (lastClaimValue == null || meetsOrBeats(rolledValue, lastClaimValue) || isAlwaysClaimable(rolledValue));

  const isRivalClaimPhase = useMemo(() => {
    if (isGameOver) return false;
    if (turn !== 'player') return false;
    if (lastClaim == null) return false;
    return lastPlayerRoll == null;
  }, [isGameOver, turn, lastClaim, lastPlayerRoll]);

  const diceDisplayMode = useMemo(() => {
    if (isRivalClaimPhase) {
      return 'question';
    }
    if (turn === 'player') {
      return lastPlayerRoll == null ? 'prompt' : 'values';
    }
    return 'values';
  }, [isRivalClaimPhase, turn, lastPlayerRoll]);

  const claimOptions = useMemo(() => buildClaimOptions(lastClaimValue), [lastClaimValue]);

  useEffect(() => {
    setClaimPickerOpen(false);
  }, [turn]);

  useEffect(() => {
    if (!mexicanFlashNonce) return;
    setShowFireworks(true);
  }, [mexicanFlashNonce]);

  function handleRollOrClaim() {
    if (controlsDisabled) return;

    if (hasRolled && !mustBluff && lastPlayerRoll != null) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      playerClaim(lastPlayerRoll);
      return;
    }

    if (hasRolled && mustBluff) return;

    setRollingAnim(true);
    Haptics.selectionAsync();
    playerRoll();
    setTimeout(() => setRollingAnim(false), 400);
  }

  function handleCallBluff() {
    if (controlsDisabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    callBluff();
  }

  function handleOpenBluff() {
    if (controlsDisabled) return;
    setClaimPickerOpen(true);
  }

  function handleSelectClaim(claim: number) {
    if (controlsDisabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playerClaim(claim);
    setClaimPickerOpen(false);
  }

  return (
    <View style={styles.root}>
      <NarrationBanner text={narration} onHeightChange={setBannerHeight} />
      <View style={{ height: bannerHeight }} />
      <FeltBackground>
        <SafeAreaView style={styles.safe}>
          <View style={styles.content}>
            {/* HEADER */}
            <View style={styles.headerCard}>
              <Text style={styles.title}>Mexican 🌮 Dice</Text>
              <Text style={styles.scoreLine}>
                You: {playerScore} | The Rival: {cpuScore}
              </Text>
              <Text style={styles.subtle}>{claimText}</Text>
              <Text style={styles.status} numberOfLines={2}>
                {narration || 'Ready to roll.'}
              </Text>
              {showCpuThinking && (
                <Text style={styles.subtleSmall}>The Rival thinking…</Text>
              )}
            </View>

            {/* DICE BLOCK */}
            <View testID="dice-area" style={styles.diceArea}>
              <View style={styles.diceRow}>
                <Dice
                  value={turn === 'player' ? playerHi : cpuHi}
                  rolling={rolling}
                  displayMode={diceDisplayMode}
                  overlayText={diceDisplayMode === 'prompt' ? 'Your' : undefined}
                />
                <View style={{ width: 24 }} />
                <Dice
                  value={turn === 'player' ? playerLo : cpuLo}
                  rolling={rolling}
                  displayMode={diceDisplayMode}
                  overlayText={diceDisplayMode === 'prompt' ? 'Roll' : undefined}
                />
              </View>
            </View>

            {/* ACTION BAR */}
            <View style={styles.controls}>
              <View style={styles.actionRow}>
                <StyledButton
                  label={hasRolled && !mustBluff ? '✅ Claim Roll' : '🎲 Roll'}
                  variant="primary"
                  onPress={handleRollOrClaim}
                  style={styles.btn}
                  disabled={controlsDisabled || (hasRolled && !rolledCanClaim)}
                />
                <StyledButton
                  label="❗ Call Bluff"
                  variant="success"
                  onPress={handleCallBluff}
                  style={styles.btn}
                  disabled={controlsDisabled}
                />
              </View>
              {hasRolled && !rolledCanClaim && !controlsDisabled && (
                <Text style={styles.rollHelper}>
                  Your roll doesn’t beat the current claim. Choose a bluff — 21 and 31 are always available.
                </Text>
              )}

              <View style={styles.bottomRow}>
                <StyledButton
                  label="🃏 Choose Claim"
                  variant="outline"
                  onPress={handleOpenBluff}
                  style={styles.btnWide}
                  disabled={controlsDisabled}
                />
              </View>

              <View style={styles.bottomRow}>
                <StyledButton
                  label="🆕 New Game"
                  variant="ghost"
                  onPress={() => newGame()}
                  style={styles.btnWide}
                />
              </View>
            </View>

            {/* FOOTER */}
            <View style={styles.footer}>
              <Pressable
                onPress={() => router.push('/rules')}
                style={({ pressed }) => ({
                  position: 'relative',
                  backgroundColor: pressed ? '#0a472a' : '#105c35',
                  borderWidth: 2,
                  borderColor: '#e0b50c',
                  paddingVertical: 10,
                  paddingHorizontal: 24,
                  borderRadius: 999,
                  shadowColor: '#e0b50c',
                  shadowOpacity: pressed ? 0.4 : 0.7,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 0 },
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                  overflow: 'hidden',
                })}
              >
                <ShimmerSweep intervalMs={3800} durationMs={900} bandWidth={80} />
                <Text
                  style={{
                    color: '#fff',
                    fontWeight: '800',
                    fontSize: 16,
                    textShadowColor: '#000',
                    textShadowRadius: 2,
                  }}
                >
                  📜 View Rules
                </Text>
              </Pressable>
            </View>
          </View>

          {/* CLAIM PICKER */}
          <BluffModal
            visible={claimPickerOpen}
            options={claimOptions}
            onCancel={() => setClaimPickerOpen(false)}
            onSelect={handleSelectClaim}
            canShowSocial={hasRolled && lastPlayerRoll === 41}
            onShowSocial={() => handleSelectClaim(41)}
          />
        </SafeAreaView>
      </FeltBackground>
      <FireworksOverlay visible={showFireworks} onDone={() => setShowFireworks(false)} />
    </View>
  );
}

const BAR_BG = 'rgba(0,0,0,0.32)';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#092E1E' },
  safe: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingBottom: 20,
  },
  headerCard: {
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderRadius: 14,
    padding: 14,
    marginTop: 8,
  },
  title: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 28,
    marginBottom: 4,
    textAlign: 'center',
  },
  scoreLine: {
    color: '#E6FFE6',
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
  },
  subtle: {
    color: '#D6F5E0',
    opacity: 0.9,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtleSmall: {
    color: '#C9F0D6',
    opacity: 0.8,
    textAlign: 'center',
    fontSize: 13,
  },
  status: {
    color: '#fff',
    opacity: 0.95,
    textAlign: 'center',
  },
  diceArea: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 260,
    marginTop: 16,
    marginBottom: 20,
  },
  diceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controls: {
    backgroundColor: BAR_BG,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
  },
  btn: { flex: 1 },
  btnWide: { flex: 1 },
  rollHelper: {
    color: '#F8E9A1',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 6,
  },
  footer: {
    alignItems: 'center',
    marginTop: 16,
  },
});
