import { NextResponse } from "next/server";
import {
  fetchRoom,
  nextRound,
  startGame,
  submitAnswers,
  submitPeerScores,
} from "@/lib/room-store";

type RouteContext = {
  params: Promise<{ code: string }>;
};

export async function GET(_: Request, context: RouteContext) {
  const { code } = await context.params;
  const room = fetchRoom(code);

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  return NextResponse.json({ room });
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as {
      action?: "start" | "submit" | "score" | "next";
      playerId?: string;
      answers?: Record<string, string>;
      scores?: Record<string, Record<string, unknown>>;
    };

    const playerId = String(body.playerId ?? "").trim();
    if (!playerId) {
      return NextResponse.json({ error: "Player id is required." }, { status: 400 });
    }

    if (body.action === "start") {
      const room = startGame(code, playerId);
      return NextResponse.json({ room });
    }

    if (body.action === "submit") {
      const room = submitAnswers(code, playerId, body.answers ?? {});
      return NextResponse.json({ room });
    }

    if (body.action === "score") {
      const room = submitPeerScores(code, playerId, body.scores ?? {});
      return NextResponse.json({ room });
    }

    if (body.action === "next") {
      const room = nextRound(code, playerId);
      return NextResponse.json({ room });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
