export interface LifetimeStats {
  gamesPlayed: number;
  playerWins: number;
  machineWins: number;
  draws: number;
  totalMachineHits: number;
  totalScoredRounds: number;
}

const STATS_KEY = "predictable.stats.v1";

const EMPTY_STATS: LifetimeStats = {
  gamesPlayed: 0,
  playerWins: 0,
  machineWins: 0,
  draws: 0,
  totalMachineHits: 0,
  totalScoredRounds: 0,
};

let memoryStats: LifetimeStats = { ...EMPTY_STATS };

export function loadLifetimeStats(): LifetimeStats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { ...memoryStats };
    const parsed = JSON.parse(raw) as Partial<LifetimeStats>;
    if (typeof parsed.gamesPlayed !== "number") return { ...EMPTY_STATS };
    return {
      gamesPlayed: parsed.gamesPlayed ?? 0,
      playerWins: parsed.playerWins ?? 0,
      machineWins: parsed.machineWins ?? 0,
      draws: parsed.draws ?? 0,
      totalMachineHits: parsed.totalMachineHits ?? 0,
      totalScoredRounds: parsed.totalScoredRounds ?? 0,
    };
  } catch {
    return { ...memoryStats };
  }
}

export function recordCompletedRun(
  machineScore: number,
  playerScore: number,
  totalRounds: number,
): LifetimeStats {
  const current = loadLifetimeStats();
  const next: LifetimeStats = {
    gamesPlayed: current.gamesPlayed + 1,
    playerWins: current.playerWins + (playerScore > machineScore ? 1 : 0),
    machineWins: current.machineWins + (machineScore > playerScore ? 1 : 0),
    draws: current.draws + (machineScore === playerScore ? 1 : 0),
    totalMachineHits: current.totalMachineHits + machineScore,
    totalScoredRounds: current.totalScoredRounds + totalRounds,
  };
  memoryStats = next;
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // Ignore blocked storage
  }
  return next;
}

export function clearLifetimeStats(): LifetimeStats {
  memoryStats = { ...EMPTY_STATS };
  try {
    window.localStorage.removeItem(STATS_KEY);
  } catch {
    // Ignore blocked storage
  }
  return { ...EMPTY_STATS };
}
