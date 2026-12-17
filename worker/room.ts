import { DurableObject } from "cloudflare:workers";
import {
  connectDuelSeat,
  createDuelState,
  isDuelSeat,
  joinDuel,
  leaveDuel,
  advanceDuelRound,
  normalizePlayerName,
  normalizeRoomCode,
  requestRematch,
  submitDuelChoice,
  submitDuelPrediction,
  toClientDuelState,
  type DuelSeat,
  type DuelState,
} from "../src/game/duel";
import {
  parseClientRoomMessage,
  ROOM_CLOSE_FULL,
  ROOM_CLOSE_REPLACED,
  type RoomErrorCode,
  type ServerRoomMessage,
} from "../src/game/protocol";
import type { Env } from "./index";

const RECORD_KEY = "room";
const RECORD_VERSION = 1;
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

interface RoomRecord {
  recordVersion: number;
  state: DuelState;
  tokens: { 1: string | null; 2: string | null };
}

interface SocketAttachment {
  seat: DuelSeat;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function seatOf(ws: WebSocket): DuelSeat | null {
  const attachment = ws.deserializeAttachment() as { seat?: unknown } | null;
  return attachment && isDuelSeat(attachment.seat) ? attachment.seat : null;
}

export class Room extends DurableObject<Env> {
  private record: RoomRecord | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const stored = await ctx.storage.get<RoomRecord>(RECORD_KEY);
      this.record =
        stored && stored.recordVersion === RECORD_VERSION ? stored : null;
    });
  }

  private async persist(record: RoomRecord): Promise<void> {
    this.record = record;
    await this.ctx.storage.put(RECORD_KEY, record);
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
  }

  private send(ws: WebSocket, message: ServerRoomMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // The close handler marks the seat disconnected.
    }
  }

  private sendError(ws: WebSocket, code: RoomErrorCode, message: string): void {
    this.send(ws, { type: "error", code, message });
  }

  private sendState(
    ws: WebSocket,
    record: RoomRecord,
    seat: DuelSeat,
  ): void {
    const token = record.tokens[seat];
    if (!token) return;
    this.send(ws, {
      type: "state",
      state: toClientDuelState(record.state, seat),
      you: { seat, token },
    });
  }

  private broadcast(record: RoomRecord, exclude?: WebSocket): void {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exclude) continue;
      const seat = seatOf(ws);
      if (seat) {
        this.sendState(ws, record, seat);
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return json(
        { error: "upgrade_required", message: "Connect with a WebSocket." },
        426,
      );
    }

    const url = new URL(request.url);
    const code = normalizeRoomCode(url.pathname.split("/").pop() ?? "");
    if (!code) {
      return json(
        { error: "invalid_room_code", message: "That room code is not valid." },
        400,
      );
    }

    const rawName = url.searchParams.get("name") ?? "";
    const suppliedToken = url.searchParams.get("token")?.trim() || null;
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    let record = this.record;
    if (!record) {
      record = {
        recordVersion: RECORD_VERSION,
        state: createDuelState(code),
        tokens: { 1: null, 2: null },
      };
    }

    let seat: DuelSeat | null = null;
    if (suppliedToken) {
      if (record.tokens[1] === suppliedToken && record.state.players[1]) {
        seat = 1;
      } else if (
        record.tokens[2] === suppliedToken &&
        record.state.players[2]
      ) {
        seat = 2;
      }
    }

    if (seat === null) {
      const joined = joinDuel(record.state, normalizePlayerName(rawName));
      if (joined.seat === null) {
        server.accept();
        server.send(
          JSON.stringify({
            type: "error",
            code: "room_full",
            message:
              "That room already has two players. Ask your friend for a new room link.",
          } satisfies ServerRoomMessage),
        );
        server.close(ROOM_CLOSE_FULL, "Room full");
        return new Response(null, { status: 101, webSocket: client });
      }
      seat = joined.seat;
      record.state = joined.state;
      record.tokens[seat] = crypto.randomUUID();
    } else {
      record.state = connectDuelSeat(record.state, seat, true);
    }

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat } satisfies SocketAttachment);

    for (const other of this.ctx.getWebSockets()) {
      if (other !== server && seatOf(other) === seat) {
        try {
          other.close(ROOM_CLOSE_REPLACED, "Seat opened in another tab");
        } catch {
          // The socket may already be closing.
        }
      }
    }

    try {
      await this.persist(record);
    } catch {
      this.sendError(
        server,
        "server_error",
        "The room could not be saved. Try again shortly.",
      );
      server.close(1011, "Storage error");
      return new Response(null, { status: 101, webSocket: client });
    }

    this.sendState(server, record, seat);
    this.broadcast(record, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer,
  ): Promise<void> {
    const seat = seatOf(ws);
    if (!seat) return;

    if (typeof message !== "string") {
      this.sendError(ws, "bad_request", "Messages must be text.");
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(message);
    } catch {
      this.sendError(ws, "bad_request", "Messages must be valid JSON.");
      return;
    }

    const action = parseClientRoomMessage(parsed);
    if (!action) {
      this.sendError(ws, "bad_request", "Unknown room action.");
      return;
    }

    const record = this.record;
    if (!record || record.state.players[seat] === null) {
      this.sendError(ws, "room_missing", "This room is no longer active.");
      return;
    }

    if (action.type === "leave") {
      record.tokens[seat] = null;
      record.state = leaveDuel(record.state, seat);
      const empty =
        record.state.players[1] === null && record.state.players[2] === null;
      if (empty) {
        this.record = null;
        await this.ctx.storage.deleteAll();
      } else {
        await this.persist(record);
        this.broadcast(record, ws);
      }
      try {
        ws.close(1000, "Left room");
      } catch {
        // The socket may already be closed.
      }
      return;
    }

    let next: DuelState;
    switch (action.type) {
      case "predict":
        next = submitDuelPrediction(record.state, seat, action.side);
        break;
      case "choose":
        next = submitDuelChoice(record.state, seat, action.side);
        break;
      case "next":
        next = advanceDuelRound(record.state, seat);
        break;
      case "rematch":
        next = requestRematch(record.state, seat);
        break;
    }

    if (next === record.state) {
      return;
    }

    record.state = next;
    await this.persist(record);
    this.broadcast(record);
  }

  async webSocketClose(
    ws: WebSocket,
    code: number,
    reason: string,
    _wasClean: boolean,
  ): Promise<void> {
    try {
      if (
        code >= 1000 &&
        code < 5000 &&
        ![1004, 1005, 1006, 1015].includes(code)
      ) {
        ws.close(code, reason);
      } else {
        ws.close();
      }
    } catch {
      // The outgoing side may already be closed.
    }

    const seat = seatOf(ws);
    if (!seat) return;
    const record = this.record;
    if (!record || record.state.players[seat] === null) return;

    const replaced = this.ctx
      .getWebSockets()
      .some(
        (other) =>
          other !== ws &&
          seatOf(other) === seat &&
          other.readyState === WebSocket.READY_STATE_OPEN,
      );
    if (replaced) return;

    const next = connectDuelSeat(record.state, seat, false);
    if (next === record.state) return;
    record.state = next;
    await this.persist(record);
    this.broadcast(record);
  }

  async alarm(): Promise<void> {
    const sockets = this.ctx.getWebSockets();
    this.record = null;
    for (const ws of sockets) {
      try {
        ws.close(1001, "Room expired");
      } catch {
        // The socket may already be closed.
      }
    }
    await this.ctx.storage.deleteAll();
  }
}
