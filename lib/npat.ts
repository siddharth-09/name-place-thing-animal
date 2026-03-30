export type Category = "name" | "place" | "animal" | "thing";
export type Phase = "lobby" | "round" | "scoring" | "review" | "finished";
export type ScoreValue = 0 | 5 | 10;

export type Answers = Record<Category, string>;

export type Player = {
  id: string;
  name: string;
};

export type RoundResult = {
  playerId: string;
  playerName: string;
  total: number;
  details: Record<Category, number>;
};

export type GameState = {
  phase: Phase;
  totalRounds: number;
  roundNumber: number;
  currentLetter: string;
  scores: Record<string, number>;
  submissions: Record<string, Answers>;
  peerScores: Record<string, Record<string, Record<Category, ScoreValue>>>;
  results: RoundResult[];
  stoppedBy?: string;
};

export type Room = {
  code: string;
  hostId: string;
  players: Player[];
  game: GameState;
  updatedAt: number;
};

export const CATEGORIES: Category[] = ["name", "place", "animal", "thing"];
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function freshGame(totalRounds: number): GameState {
  return {
    phase: "lobby",
    totalRounds,
    roundNumber: 1,
    currentLetter: "A",
    scores: {},
    submissions: {},
    peerScores: {},
    results: [],
  };
}

export function makeRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let next = "";
  for (let i = 0; i < 5; i += 1) {
    next += alphabet[Math.floor(Math.random() * alphabet.length)] ?? "A";
  }
  return next;
}

export function pickLetter(lastLetter = "") {
  let letter = LETTERS[Math.floor(Math.random() * LETTERS.length)] ?? "A";
  while (letter === lastLetter && LETTERS.length > 1) {
    letter = LETTERS[Math.floor(Math.random() * LETTERS.length)] ?? "A";
  }
  return letter;
}

export function normalize(input: string) {
  return input.trim().toLowerCase();
}

export function sanitizeAnswers(raw: Partial<Answers>): Answers {
  const next: Answers = {
    name: String(raw.name ?? "").slice(0, 40).trim(),
    place: String(raw.place ?? "").slice(0, 40).trim(),
    animal: String(raw.animal ?? "").slice(0, 40).trim(),
    thing: String(raw.thing ?? "").slice(0, 40).trim(),
  };
  return next;
}

export function sanitizeScoreValue(raw: unknown): ScoreValue {
  const value = Number(raw);
  if (value === 10 || value === 5 || value === 0) return value;
  return 0;
}

export function canStopRound(submission: Answers | undefined) {
  if (!submission) return false;
  return CATEGORIES.every((category) => submission[category].trim().length > 0);
}

export function scoreRound(room: Room): Room {
  if (room.game.phase !== "scoring") return room;

  const nextScores: Record<string, number> = { ...room.game.scores };
  const results: RoundResult[] = [];

  for (const player of room.players) {
    const details: Record<Category, number> = {
      name: 0,
      place: 0,
      animal: 0,
      thing: 0,
    };

    for (const category of CATEGORIES) {
      let total = 0;
      let count = 0;

      for (const scorer of room.players) {
        if (scorer.id === player.id) continue;
        const categoryScore = room.game.peerScores[scorer.id]?.[player.id]?.[category];
        if (categoryScore === undefined) continue;
        total += categoryScore;
        count += 1;
      }

      details[category] = count === 0 ? 0 : Math.round(total / count);
    }

    const total = CATEGORIES.reduce((sum, category) => sum + details[category], 0);
    nextScores[player.id] = (nextScores[player.id] ?? 0) + total;
    results.push({
      playerId: player.id,
      playerName: player.name,
      total,
      details,
    });
  }

  return {
    ...room,
    game: {
      ...room.game,
      phase: room.game.roundNumber >= room.game.totalRounds ? "finished" : "review",
      scores: nextScores,
      results: results.sort((a, b) => b.total - a.total),
    },
    updatedAt: Date.now(),
  };
}

export function hasAllPeerScores(room: Room) {
  return room.players.every((scorer) => {
    const sheet = room.game.peerScores[scorer.id];
    if (!sheet) return false;

    return room.players.every((target) => {
      if (target.id === scorer.id) return true;
      const byCategory = sheet[target.id];
      if (!byCategory) return false;
      return CATEGORIES.every((category) => byCategory[category] !== undefined);
    });
  });
}
