import { NextResponse } from "next/server";
import { createRoom, joinRoom } from "@/lib/room-store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "create" | "join";
      hostName?: string;
      totalRounds?: number;
      code?: string;
      playerName?: string;
    };

    if (body.action === "create") {
      const hostName = String(body.hostName ?? "").trim();
      const totalRounds = Number(body.totalRounds ?? 5);

      if (!hostName) {
        return NextResponse.json({ error: "Host name is required." }, { status: 400 });
      }

      if (!Number.isInteger(totalRounds) || totalRounds < 1 || totalRounds > 12) {
        return NextResponse.json(
          { error: "Rounds must be between 1 and 12." },
          { status: 400 },
        );
      }

      const result = createRoom(hostName, totalRounds);
      return NextResponse.json(result);
    }

    if (body.action === "join") {
      const code = String(body.code ?? "").toUpperCase().trim();
      const playerName = String(body.playerName ?? "").trim();

      if (!code || !playerName) {
        return NextResponse.json(
          { error: "Code and player name are required." },
          { status: 400 },
        );
      }

      const result = joinRoom(code, playerName);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
