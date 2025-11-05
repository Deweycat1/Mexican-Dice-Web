import { useGameStore } from '../state/useGameStore';

const resetToNewGame = () => {
  useGameStore.getState().newGame();
};

const flushCpuTurn = async () => {
  jest.advanceTimersByTime(200);
  await Promise.resolve();
};

describe('turn flow and scoring', () => {
  let randomSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    randomSpy = jest.spyOn(Math, 'random').mockImplementation(() => 0.6);
    resetToNewGame();
  });

  afterEach(() => {
    jest.useRealTimers();
    randomSpy.mockRestore();
  });

  test('caller keeps turn after wrong bluff call', async () => {
    useGameStore.setState((s) => ({
      ...s,
      turn: 'player',
      lastClaim: 64,
      lastAction: 'normal',
      lastCpuRoll: 64,
      lastPlayerRoll: null,
      message: 'The Rival claims 64. Your move — roll & claim or call bluff.',
    }));

    useGameStore.getState().callBluff();

    const afterCall = useGameStore.getState();
    expect(afterCall.playerScore).toBe(4);
    expect(afterCall.cpuScore).toBe(5);
    expect(afterCall.turn).toBe('player');
    expect(afterCall.lastClaim).toBeNull();

    useGameStore.getState().playerRoll();
    expect(useGameStore.getState().turn).toBe('player');
  });

  test('reverse vs Mexican truthful penalises caller by 2 and keeps turn', async () => {
    useGameStore.setState((s) => ({
      ...s,
      turn: 'cpu',
      lastClaim: 31,
      lastAction: 'reverseVsMexican',
      lastPlayerRoll: 31,
      lastCpuRoll: 21,
      message: 'You claim 31 (Reverse) against Mexican 🌮.',
    }));

    useGameStore.getState().callBluff();

    const state = useGameStore.getState();
    expect(state.cpuScore).toBe(3);
    expect(state.playerScore).toBe(5);
    expect(state.turn).toBe('cpu');

    await flushCpuTurn();
  });

  test('reverse vs Mexican bluff penalises liar by 2 and keeps turn', async () => {
    useGameStore.setState((s) => ({
      ...s,
      turn: 'cpu',
      lastClaim: 31,
      lastAction: 'reverseVsMexican',
      lastPlayerRoll: 52,
      lastCpuRoll: 21,
      message: 'You claim 31 (Reverse) against Mexican 🌮.',
    }));

    useGameStore.getState().callBluff();

    const state = useGameStore.getState();
    expect(state.playerScore).toBe(3);
    expect(state.cpuScore).toBe(5);
    expect(state.turn).toBe('cpu');

    await flushCpuTurn();
  });

  test('failing to answer Mexican immediately loses 2 and passes to cpu', async () => {
    useGameStore.setState((s) => ({
      ...s,
      turn: 'player',
      lastClaim: 21,
      lastAction: 'normal',
      lastCpuRoll: 21,
      message: 'The Rival claims 21 (Mexican 🌮). You must roll a real 21, 31, or 41 or bluff 21/31 — otherwise call bluff.',
    }));

    useGameStore.getState().playerClaim(65);

    const state = useGameStore.getState();
    expect(state.playerScore).toBe(3);
    expect(state.cpuScore).toBe(5);
    expect(state.turn).toBe('cpu');
    expect(state.lastClaim).toBeNull();

    await flushCpuTurn();
  });

  test('player can reverse previous claim with 31', () => {
    useGameStore.setState((s) => ({
      ...s,
      turn: 'player',
      lastClaim: 51,
      lastAction: 'normal',
      lastCpuRoll: 51,
      lastPlayerRoll: 31,
      message: 'The Rival claims 51. Your move — roll & claim or call bluff.',
    }));

    useGameStore.getState().playerClaim(31);

    const state = useGameStore.getState();
    expect(state.turn).toBe('cpu');
    expect(state.message).toContain('reversed 51 with 31');
  });
});
