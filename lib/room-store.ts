import { randomUUID } from "node:crypto";
import {
  CATEGORIES,
  Room,
  ScoreValue,
  freshGame,
  hasAllPeerScores,
  makeRoomCode,
  pickLetter,
  canStopRound,
  sanitizeAnswers,
  sanitizeScoreValue,
  scoreRound,
  type Answers,
} from "./npat";
import { publishRoom } from "./room-events";

const rooms = new Map<string, Room>();
const MAX_ROOM_AGE_MS = 1000 * 60 * 60 * 24;

function pruneRooms() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > MAX_ROOM_AGE_MS) {
      rooms.delete(code);
    }
  }
}

function getRoom(code: string) {
  pruneRooms();
  return rooms.get(code.toUpperCase()) ?? null;
}

function saveRoom(room: Room) {
  const nextRoom = { ...room, updatedAt: Date.now() };
  rooms.set(room.code.toUpperCase(), nextRoom);
  publishRoom(nextRoom);
  return nextRoom;
}

function ensurePlayer(room: Room, playerId: string) {
  return room.players.find((player) => player.id === playerId) ?? null;
}

export function createRoom(hostName: string, totalRounds: number) {
  let code = makeRoomCode();
  while (rooms.has(code)) {
    code = makeRoomCode();
  }

  const hostId = randomUUID();
  const room: Room = {
    code,
    hostId,
    players: [{ id: hostId, name: hostName.trim() }],
    game: freshGame(totalRounds),
    updatedAt: Date.now(),
  };

  return { room: saveRoom(room), playerId: hostId };
}

export function joinRoom(code: string, playerName: string) {
  const room = getRoom(code);
  if (!room) {
    throw new Error("Room not found.");
  }

  if (room.game.phase !== "lobby") {
    throw new Error("Game already started.");
  }

  if (
    room.players.some(
      (player) => player.name.toLowerCase() === playerName.trim().toLowerCase(),
    )
  ) {
    throw new Error("Player name already exists in this room.");
  }

  const playerId = randomUUID();
  room.players = [...room.players, { id: playerId, name: playerName.trim() }];
  return { room: saveRoom(room), playerId };
}

export function fetchRoom(code: string) {
  return getRoom(code);
}

export function startGame(code: string, playerId: string) {
  const room = getRoom(code);
  if (!room) throw new Error("Room not found.");
  if (room.hostId !== playerId) throw new Error("Only host can start.");
  if (room.players.length < 2) throw new Error("Need at least 2 players.");
  if (room.game.phase !== "lobby") throw new Error("Game already started.");

  const scores: Record<string, number> = {};
  for (const player of room.players) {
    scores[player.id] = 0;
  }

  room.game = {
    ...room.game,
    phase: "round",
    roundNumber: 1,
    currentLetter: pickLetter(),
    scores,
    submissions: {},
    peerScores: {},
    results: [],
    stoppedBy: undefined,
  };

  return saveRoom(room);
}

export function submitAnswers(code: string, playerId: string, answers: Partial<Answers>) {
  const room = getRoom(code);
  if (!room) throw new Error("Room not found.");
  if (!ensurePlayer(room, playerId)) throw new Error("Player not in room.");
  if (room.game.phase !== "round" && room.game.phase !== "scoring") {
    throw new Error("Round is not active.");
  }

  const sanitized = sanitizeAnswers(answers);
  room.game.submissions = {
    ...room.game.submissions,
    [playerId]: sanitized,
  };

  // First complete submission ends the writing phase immediately.
  if (room.game.phase === "round" && !room.game.stoppedBy && canStopRound(sanitized)) {
    room.game.phase = "scoring";
    room.game.stoppedBy = playerId;
    room.game.peerScores = {};
  }

  return saveRoom(room);
}

export function submitPeerScores(
  code: string,
  playerId: string,
  scores: Record<string, Record<string, unknown>>,
) {
  const room = getRoom(code);
  if (!room) throw new Error("Room not found.");
  const scorer = ensurePlayer(room, playerId);
  if (!scorer) throw new Error("Player not in room.");
  if (room.game.phase !== "scoring") throw new Error("Scoring is not active.");

  const sheet: Record<string, Record<(typeof CATEGORIES)[number], ScoreValue>> = {};

  for (const target of room.players) {
    if (target.id === scorer.id) {
      if (scores[target.id]) {
        throw new Error("You cannot score yourself.");
      }
      continue;
    }

    const rawByCategory = scores[target.id];
    if (!rawByCategory) {
      throw new Error(`Missing scores for ${target.name}.`);
    }

    sheet[target.id] = {
      name: sanitizeScoreValue(rawByCategory.name),
      place: sanitizeScoreValue(rawByCategory.place),
      animal: sanitizeScoreValue(rawByCategory.animal),
      thing: sanitizeScoreValue(rawByCategory.thing),
    };
  }

  room.game.peerScores = {
    ...room.game.peerScores,
    [playerId]: sheet,
  };

  if (hasAllPeerScores(room)) {
    const scored = scoreRound(room);

    if (scored.game.phase === "finished") {
      return saveRoom(scored);
    }

    scored.game = {
      ...scored.game,
      phase: "round",
      roundNumber: scored.game.roundNumber + 1,
      currentLetter: pickLetter(scored.game.currentLetter),
      submissions: {},
      peerScores: {},
      stoppedBy: undefined,
    };

    return saveRoom(scored);
  }

  return saveRoom(room);
}

export function stopRound(code: string, playerId: string) {
  // Deprecated in current flow, kept for compatibility if older client calls it.
  return submitAnswers(code, playerId, {});
}

export function nextRound(code: string, playerId: string) {
  const room = getRoom(code);
  if (!room) throw new Error("Room not found.");
  if (room.hostId !== playerId) throw new Error("Only host can continue.");
  if (room.game.phase !== "review") throw new Error("Round is not in review.");

  room.game = {
    ...room.game,
    phase: "round",
    roundNumber: room.game.roundNumber + 1,
    currentLetter: pickLetter(room.game.currentLetter),
    submissions: {},
    peerScores: {},
    results: [],
    stoppedBy: undefined,
  };

  return saveRoom(room);
}
