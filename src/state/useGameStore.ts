import { create } from 'zustand';

import LearningAIDiceOpponent from '../ai/LearningAIOpponent';
import { loadAiState, saveAiState } from '../ai/persistence';
import type { DicePair } from '../engine/mexican';

import {
  compareClaims,
  isAlwaysClaimable,
  isLegalRaise,
  isMexican,
  isReverseOf,
  meetsOrBeats,
  normalizeRoll,
  resolveBluff,
  categorizeClaim,
  claimMatchesRoll,
  nextHigherClaim,
} from '../engine/mexican';
import { formatCallBluffMessage } from '../utils/narration';

export type Turn = 'player' | 'cpu';
export type LastAction = 'normal' | 'reverseVsMexican';

const STARTING_SCORE = 5;

const other = (turn: Turn): Turn => (turn === 'player' ? 'cpu' : 'player');
const clampFloor = (value: number) => Math.max(0, value);

const aiOpponent = new LearningAIDiceOpponent('cpu');
aiOpponent.setRules(compareClaims, nextHigherClaim, categorizeClaim, claimMatchesRoll);

void loadAiState<ReturnType<typeof aiOpponent.state>>().then((state) => {
  if (state) {
    aiOpponent.loadState(state);
  }
}).catch(() => {
  // ignore persistence load errors; AI will learn from scratch
});

let roundIndexCounter = 0;
let pendingCpuRaise: { claim: number; roll: DicePair; normalized: number } | null = null;

const persistAiState = () => {
  void saveAiState(aiOpponent.state());
};

const settlePendingCpuRaise = (opponentCalled: boolean) => {
  if (!pendingCpuRaise) return;
  aiOpponent.observeOurRaiseResolved('player', pendingCpuRaise.claim, pendingCpuRaise.normalized, opponentCalled);
  pendingCpuRaise = null;
  persistAiState();
};

export type Store = {
  playerScore: number;
  cpuScore: number;
  turn: Turn;

  lastClaim: number | null;
  lastAction: LastAction;
  lastPlayerRoll: number | null;
  lastCpuRoll: number | null;

  isRolling: boolean;
  mustBluff: boolean;
  message: string;
  mexicanFlashNonce: number;

  turnLock: boolean;
  isBusy: boolean;
  gameOver: Turn | null;

  newGame(): void;
  resetRound(): void;

  playerRoll(): void;
  playerClaim(claim: number): void;
  callBluff(): void;
  cpuTurn(): Promise<void> | void;

  beginTurnLock(): void;
  endTurnLock(): void;

  buildBanner(): string;
  setMessage(msg: string): void;
};

export const useGameStore = create<Store>((set, get) => {
  const beginTurnLock = () => set({ turnLock: true });
  const endTurnLock = () => set({ turnLock: false });

  const rollDice = (): { values: [number, number]; normalized: number } => {
    const rollDie = () => Math.floor(Math.random() * 6) + 1;
    const d1 = rollDie();
    const d2 = rollDie();
    return {
      values: [d1, d2],
      normalized: normalizeRoll(d1, d2),
    };
  };

  const applyLoss = (who: Turn, amount: 1 | 2, message: string) => {
    const state = get();
    const updatedPlayer = clampFloor(state.playerScore - (who === 'player' ? amount : 0));
    const updatedCpu = clampFloor(state.cpuScore - (who === 'cpu' ? amount : 0));
    const loserScore = who === 'player' ? updatedPlayer : updatedCpu;
    const finished = loserScore <= 0;
    const finalMessage = finished
      ? who === 'player'
        ? 'You hit 0 points. The Rival wins.'
        : 'The Rival hit 0 points. You win!'
      : message;

    set({
      playerScore: updatedPlayer,
      cpuScore: updatedCpu,
      gameOver: finished ? other(who) : null,
      message: finalMessage,
    });

    return { gameOver: finished };
  };

  const resetRound = () => {
    roundIndexCounter += 1;
    pendingCpuRaise = null;
    set({
      lastClaim: null,
      lastAction: 'normal',
      lastPlayerRoll: null,
      lastCpuRoll: null,
      mustBluff: false,
      isRolling: false,
    });
  };

  const computeLegalTruth = (prev: number | null, actual: number) => {
    if (isAlwaysClaimable(actual)) return true;
    if (prev == null) return true;
    if (isReverseOf(prev, actual)) return true;
    return compareClaims(actual, prev) >= 0;
  };

  const processCallBluff = (caller: Turn) => {
    const state = get();
    const { lastClaim, lastAction, lastPlayerRoll, lastCpuRoll } = state;

    if (lastClaim == null) {
      set({ message: 'No claim to challenge yet.' });
      return { gameOver: false };
    }

    const prevBy: Turn = other(caller);
    const prevActual = prevBy === 'player' ? lastPlayerRoll : lastCpuRoll;

    if (caller === 'cpu') {
      aiOpponent.observeShowdown('player', lastClaim, lastPlayerRoll);
    }

    const { outcome, penalty } = resolveBluff(
      lastClaim,
      prevActual ?? Number.NaN,
      lastAction === 'reverseVsMexican'
    );

    if (prevActual === 21) {
      set({ mexicanFlashNonce: Date.now() });
    }

    const liar = outcome === +1;
    const loser = liar ? prevBy : caller;
    const lossAmount: 1 | 2 = penalty === 2 ? 2 : 1;

    const callerName = caller === 'player' ? 'You' : 'The Rival';
    const defenderName = prevBy === 'player' ? 'You' : 'The Rival';
    const defenderToldTruth = !liar;

    const message = formatCallBluffMessage({
      callerName,
      defenderName,
      defenderToldTruth,
      penalty: lossAmount,
      useEmDash: false,
    });

    const result = applyLoss(loser, lossAmount, message);
    aiOpponent.observeRoundOutcome(loser === 'player');
    persistAiState();
    pendingCpuRaise = null;

    if (!result.gameOver) {
      resetRound();
      set({ turn: caller });
    }

    return result;
  };

  const cpuTurn = async () => {
    const start = get();
    if (start.gameOver || start.turn !== 'cpu' || start.turnLock) {
      return;
    }

    beginTurnLock();
    set({ isBusy: true });

    try {
      await new Promise((resolve) => setTimeout(resolve, 120));

      const state = get();
      if (state.gameOver || state.turn !== 'cpu') return;

      const { lastClaim, lastPlayerRoll } = state;
      const previousClaim = lastClaim ?? null;
      const roll = rollDice();
      const dicePair: DicePair = roll.values;
      const actual = roll.normalized;
      set({ lastCpuRoll: actual });

      if (actual === 41) {
        pendingCpuRaise = null;
        resetRound();
        set({
          turn: 'player',
          message: 'The Rival shows Social (41). Round resets.',
        });
        return;
      }

      const action = aiOpponent.decideAction('player', lastClaim ?? null, dicePair, roundIndexCounter);

      if (action.type === 'call_bluff') {
        pendingCpuRaise = null;
        const result = processCallBluff('cpu');
        endTurnLock();
        set({ isBusy: false });
        if (!result.gameOver && get().turn === 'cpu') {
          await cpuTurn();
        }
        return;
      }

      const legalTruth = computeLegalTruth(lastClaim, actual);
      let claim = action.claim;

      if (claim === 41 && actual !== 41) {
        claim = legalTruth ? actual : nextHigherClaim(lastClaim ?? actual) ?? 21;
      }

      if (!isLegalRaise(lastClaim, claim)) {
        claim = legalTruth ? actual : nextHigherClaim(lastClaim ?? actual) ?? 21;
      }

      const actionFlag: LastAction =
        lastClaim === 21 && claim === 31 ? 'reverseVsMexican' : 'normal';

      if (previousClaim != null) {
        aiOpponent.observeOpponentRaiseSize('player', previousClaim, claim);
        persistAiState();
      }

      pendingCpuRaise = {
        claim,
        roll: dicePair,
        normalized: actual,
      };

      const message = (() => {
        if (previousClaim != null && isReverseOf(previousClaim, claim)) {
          return `The Rival reversed ${previousClaim} with ${claim}. Your move — roll & claim or call bluff.`;
        }
        if (claim === 21) {
          return 'The Rival claims 21 (Mexican 🌮). You must roll a real 21, 31, or 41 or bluff 21/31 — otherwise call bluff.';
        }
        if (isAlwaysClaimable(claim)) {
          return `The Rival claims ${claim}. Your move — roll & claim or call bluff.`;
        }
        return `The Rival claims ${claim}. Your move — roll & claim or call bluff.`;
      })();

      set({
        lastClaim: claim,
        lastAction: actionFlag,
        turn: 'player',
        lastPlayerRoll: null,
        mustBluff: false,
        message,
      });
    } finally {
      set({ isBusy: false });
      endTurnLock();
    }
  };

  return {
    playerScore: STARTING_SCORE,
    cpuScore: STARTING_SCORE,
    turn: 'player',

    lastClaim: null,
    lastAction: 'normal',
    lastPlayerRoll: null,
    lastCpuRoll: null,

    isRolling: false,
    mustBluff: false,
    message: 'Welcome to Mexican 🌮 Dice!',
    mexicanFlashNonce: 0,

    turnLock: false,
    isBusy: false,
    gameOver: null,

    newGame: () => {
      roundIndexCounter = 0;
      pendingCpuRaise = null;
      set({
        playerScore: STARTING_SCORE,
        cpuScore: STARTING_SCORE,
        turn: 'player',
        lastClaim: null,
        lastAction: 'normal',
        lastPlayerRoll: null,
        lastCpuRoll: null,
        isRolling: false,
        mustBluff: false,
        message: 'New game — good luck!',
        turnLock: false,
        isBusy: false,
        gameOver: null,
        mexicanFlashNonce: 0,
      });
    },

    resetRound,

    playerRoll: () => {
      const state = get();
      if (state.gameOver || state.turn !== 'player' || state.turnLock) return;
      if (state.lastPlayerRoll !== null) return;

      if (pendingCpuRaise) {
        settlePendingCpuRaise(false);
      }

      beginTurnLock();
      set({ isRolling: true });

      const { normalized: actual } = rollDice();
      const legalTruth = computeLegalTruth(state.lastClaim, actual);

      set((prev) => ({
        lastPlayerRoll: actual,
        mustBluff: !legalTruth,
        isRolling: false,
        message: legalTruth
          ? `You rolled ${actual}. Claim it or choose a bluff.`
          : `You rolled ${actual}. You must bluff with a higher claim (21 or 31 are always available).`,
        mexicanFlashNonce: actual === 21 ? Date.now() : prev.mexicanFlashNonce,
      }));

      endTurnLock();
    },

    playerClaim: (claim: number) => {
      const state = get();
      if (state.gameOver || state.turn !== 'player' || state.turnLock) return;

      if (pendingCpuRaise) {
        settlePendingCpuRaise(false);
      }

      beginTurnLock();
      set({ isBusy: true });

      const prev = state.lastClaim;

      if (prev === 21 && claim !== 21 && claim !== 31) {
        const result = applyLoss('player', 2, 'You failed to answer Mexican 🌮 with 21 or 31. You lose 2.');
        aiOpponent.observeRoundOutcome(true);
        persistAiState();
        if (!result.gameOver) {
          resetRound();
          set({ turn: 'cpu' });
          endTurnLock();
          set({ isBusy: false });
          cpuTurn();
        } else {
          set({ isBusy: false });
          endTurnLock();
        }
        return;
      }

      if (!isLegalRaise(prev, claim)) {
        set({
          message:
            prev == null
              ? 'Choose a valid claim.'
              : `Claim ${claim} must beat ${prev}.`,
          isBusy: false,
        });
        endTurnLock();
        return;
      }

      if (claim === 41) {
        if (state.lastPlayerRoll !== 41) {
          set({
            message: '41 is Social and must be shown, not bluffed.',
            isBusy: false,
          });
          endTurnLock();
          return;
        }

        resetRound();
        set({
          turn: 'cpu',
          message: 'Social (41) shown — round resets.',
        });
        set({ isBusy: false });
        endTurnLock();
        cpuTurn();
        return;
      }

      const action: LastAction =
        prev === 21 && claim === 31 ? 'reverseVsMexican' : 'normal';

      const message = (() => {
        if (prev != null && isReverseOf(prev, claim)) {
          return `You reversed ${prev} with ${claim}.`;
        }
        if (claim === 21) {
          return 'You claim 21 (Mexican 🌮). The Rival must roll a real 21, 31, or 41 or bluff 21/31 — otherwise call bluff.';
        }
        if (claim === 31 || claim === 41) {
          return `You claim ${claim}. The Rival must roll a real 21 or bluff 21/31 — otherwise call bluff.`;
        }
        return `You claim ${claim}.`;
      })();

      set({
        lastClaim: claim,
        lastAction: action,
        turn: 'cpu',
        mustBluff: false,
        lastPlayerRoll: state.lastPlayerRoll,
        message,
      });

      set({ isBusy: false });
      endTurnLock();

      if (!get().gameOver) {
        cpuTurn();
      }
    },

    callBluff: () => {
      const state = get();
      if (state.gameOver || state.turnLock) return;

      if (state.turn === 'player' && pendingCpuRaise) {
        settlePendingCpuRaise(true);
      }

      beginTurnLock();
      set({ isBusy: true });

      const caller = state.turn;
      const result = processCallBluff(caller);

      set({ isBusy: false });
      endTurnLock();

      if (!result.gameOver && get().turn === 'cpu') {
        cpuTurn();
      }
    },

    cpuTurn,

    beginTurnLock,
    endTurnLock,

    buildBanner: () => {
      const state = get();
      if (isMexican(state.lastClaim)) {
        return state.turn === 'player'
          ? 'The Rival claims 21 (Mexican 🌮). You must roll a real 21, 31, or 41 or bluff 21/31 — otherwise call bluff.'
          : 'You claimed 21 (Mexican 🌮). The Rival must roll a real 21, 31, or 41 or bluff 21/31 — otherwise call bluff.';
      }
      return state.message;
    },

    setMessage: (msg: string) => set({ message: msg }),
  };
});
