"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, type Answers, type Room, type ScoreValue } from "@/lib/npat";
import { MenuCard } from "./components/npat/MenuCard";
import { RoomLayout } from "./components/npat/RoomLayout";

type View = "menu" | "howto" | "create" | "join" | "room";

type SessionState = {
  code: string;
  playerId: string;
};

const SESSION_KEY = "npat_session_v1";

function readSession(): SessionState {
  if (typeof window === "undefined") {
    return { code: "", playerId: "" };
  }

  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return { code: "", playerId: "" };
    const parsed = JSON.parse(raw) as SessionState;
    return {
      code: String(parsed.code ?? ""),
      playerId: String(parsed.playerId ?? ""),
    };
  } catch {
    return { code: "", playerId: "" };
  }
}

function emptyAnswers(): Answers {
  return {
    name: "",
    place: "",
    animal: "",
    thing: "",
  };
}

async function parseJson<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    const message = payload.error ?? "Request failed.";
    throw new Error(message);
  }
  return payload;
}

export default function Home() {
  const [view, setView] = useState<View>("menu");
  const [playerName, setPlayerName] = useState("");
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [roundCount, setRoundCount] = useState("5");
  const [session, setSession] = useState<SessionState>({ code: "", playerId: "" });
  const [room, setRoom] = useState<Room | null>(null);
  const [draftAnswers, setDraftAnswers] = useState<Answers>(emptyAnswers());
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const autoSubmitRoundKeyRef = useRef("");
  const draftInitRoundKeyRef = useRef("");

  const isInRoom = view === "room" && Boolean(session.code) && Boolean(session.playerId);
  const me = room?.players.find((player) => player.id === session.playerId) ?? null;
  const isHost = room?.hostId === session.playerId;
  const mySubmission = room?.game.submissions[session.playerId];
  const hasSubmitted = Boolean(mySubmission);
  const hasScored = Boolean(room?.game.peerScores[session.playerId]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const stored = readSession();
    if (stored.code && stored.playerId) {
      setSession(stored);
      setView("room");
    }

    // Load persisted session only after mount so SSR and client first paint match.
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (session.code && session.playerId) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  }, [session]);

  useEffect(() => {
    if (!session.code) return;

    let closed = false;

    const initialFetch = async () => {
      try {
        const response = await fetch(`/api/rooms/${session.code}`, { cache: "no-store" });
        if (response.status === 404) {
          setError("Room not found. It may have expired.");
          setSession({ code: "", playerId: "" });
          setRoom(null);
          setView("menu");
          return;
        }
        const payload = await parseJson<{ room: Room }>(response);
        if (!closed) {
          setRoom(payload.room);
        }
      } catch (requestError) {
        if (!closed) {
          const message =
            requestError instanceof Error ? requestError.message : "Failed to fetch room.";
          setError(message);
        }
      }
    };

    initialFetch();

    const source = new EventSource(`/api/rooms/${session.code}/events`);
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { room: Room };
        setRoom(payload.room);
      } catch {
        // Ignore malformed stream payloads.
      }
    };

    source.onerror = () => {
      // Browser auto-reconnects EventSource.
    };

    return () => {
      closed = true;
      source.close();
    };
  }, [session.code]);

  useEffect(() => {
    if (!room) return;
    if (room.game.phase !== "round") return;

    const key = `${room.code}:${room.game.roundNumber}:${session.playerId}`;
    if (draftInitRoundKeyRef.current === key) return;
    draftInitRoundKeyRef.current = key;

    const existing = room.game.submissions[session.playerId];
    if (existing) {
      setDraftAnswers(existing);
    } else {
      setDraftAnswers(emptyAnswers());
    }
  }, [room, room?.code, room?.game.roundNumber, room?.game.phase, session.playerId]);

  useEffect(() => {
    if (!room) return;
    if (room.game.phase !== "scoring") return;

    const key = `${room.code}:${room.game.roundNumber}:${session.playerId}`;
    if (autoSubmitRoundKeyRef.current === key) return;
    if (room.game.submissions[session.playerId]) return;

    const hasAnyDraft = CATEGORIES.some(
      (category) => draftAnswers[category].trim().length > 0,
    );

    if (!hasAnyDraft) return;

    autoSubmitRoundKeyRef.current = key;
    void (async () => {
      try {
        const response = await fetch(`/api/rooms/${session.code}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "submit",
            playerId: session.playerId,
            answers: draftAnswers,
          }),
        });

        const payload = await parseJson<{ room: Room }>(response);
        setRoom(payload.room);
        setNotice("Round ended. Your current draft was auto-submitted.");
      } catch (requestError) {
        const message =
          requestError instanceof Error ? requestError.message : "Auto-submit failed.";
        setError(message);
      }
    })();
  }, [room, session.playerId, session.code, draftAnswers]);

  const leaderboard = useMemo(() => {
    if (!room) return [];
    return [...room.players].sort(
      (a, b) => (room.game.scores[b.id] ?? 0) - (room.game.scores[a.id] ?? 0),
    );
  }, [room]);

  const createRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          hostName: playerName,
          totalRounds: Number(roundCount),
        }),
      });

      const payload = await parseJson<{ room: Room; playerId: string }>(response);
      setSession({ code: payload.room.code, playerId: payload.playerId });
      setRoom(payload.room);
      setView("room");
      setNotice(`Room ${payload.room.code} created. Share this code with friends.`);
      setPlayerName("");
      setRoomCodeInput("");
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Create failed.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const joinRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join",
          code: roomCodeInput,
          playerName,
        }),
      });

      const payload = await parseJson<{ room: Room; playerId: string }>(response);
      setSession({ code: payload.room.code, playerId: payload.playerId });
      setRoom(payload.room);
      setView("room");
      setNotice(`Joined room ${payload.room.code}.`);
      setPlayerName("");
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Join failed.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const callRoomAction = async (
    action: "start" | "submit" | "score" | "next",
    answers?: Partial<Answers>,
    scores?: Record<string, Record<string, ScoreValue>>,
  ) => {
    if (!session.code || !session.playerId) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/rooms/${session.code}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          playerId: session.playerId,
          answers,
          scores,
        }),
      });

      const payload = await parseJson<{ room: Room }>(response);
      setRoom(payload.room);

      if (action === "submit") {
        setNotice("Answers submitted.");
      }
      if (action === "score") {
        setNotice("Scores submitted.");
      }
      if (action === "next") {
        setNotice("Next round started.");
      }
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Action failed.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const submitAnswers = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await callRoomAction("submit", draftAnswers);
  };

  const submitPeerScores = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!room) return;

    const formData = new FormData(event.currentTarget);
    const scores: Record<string, Record<string, ScoreValue>> = {};

    for (const target of room.players) {
      if (target.id === session.playerId) continue;

      scores[target.id] = {
        name: Number(formData.get(`${target.id}:name`) ?? 0) as ScoreValue,
        place: Number(formData.get(`${target.id}:place`) ?? 0) as ScoreValue,
        animal: Number(formData.get(`${target.id}:animal`) ?? 0) as ScoreValue,
        thing: Number(formData.get(`${target.id}:thing`) ?? 0) as ScoreValue,
      };
    }

    await callRoomAction("score", undefined, scores);
  };

  const changeMenuView = (nextView: "menu" | "howto" | "create" | "join") => {
    setView(nextView);
    setError("");
    setNotice("");
  };

  const copyRoomCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setNotice("Room code copied.");
      setError("");
    } catch {
      setError("Could not copy room code.");
    }
  };

  const leaveRoom = () => {
    setSession({ code: "", playerId: "" });
    setRoom(null);
    setView("menu");
    setError("");
    setNotice("");
    setDraftAnswers(emptyAnswers());
  };

  const submittedCount = room ? Object.keys(room.game.submissions).length : 0;
  const scoreSubmittedCount = room ? Object.keys(room.game.peerScores).length : 0;
  const stoppedByName =
    room?.players.find((player) => player.id === room.game.stoppedBy)?.name ?? "";

  return (
    <main className="app-root">
      <section className="center-wrap">
        {!isInRoom ? (
          <MenuCard
            view={view === "room" ? "menu" : view}
            loading={loading}
            playerName={playerName}
            roomCodeInput={roomCodeInput}
            roundCount={roundCount}
            error={error}
            notice={notice}
            onChangeView={changeMenuView}
            onPlayerNameChange={setPlayerName}
            onRoomCodeInputChange={(value) => setRoomCodeInput(value.toUpperCase())}
            onRoundCountChange={setRoundCount}
            onCreateRoom={createRoom}
            onJoinRoom={joinRoom}
          />
        ) : null}

        {isInRoom && room ? (
          <RoomLayout
            room={room}
            currentPlayerId={session.playerId}
            currentPlayerName={me?.name ?? ""}
            isHost={Boolean(isHost)}
            loading={loading}
            hasSubmitted={hasSubmitted}
            hasScored={hasScored}
            draftAnswers={draftAnswers}
            leaderboard={leaderboard}
            submittedCount={submittedCount}
            scoreSubmittedCount={scoreSubmittedCount}
            stoppedByName={stoppedByName}
            onDraftChange={(category, value) =>
              setDraftAnswers((current) => ({ ...current, [category]: value }))
            }
            onSubmitAnswers={submitAnswers}
            onSubmitPeerScores={submitPeerScores}
            onStartGame={() => void callRoomAction("start")}
            onNextRound={() => void callRoomAction("next")}
            onCopyRoomCode={copyRoomCode}
            onLeaveRoom={leaveRoom}
          />
        ) : null}
      </section>
    </main>
  );
}
