import { isChoiceSide, isDuelSeat, type DuelSeat, type DuelState } from "./duel";
import type { ChoiceSide } from "./types";

export type ClientRoomMessage =
  | { type: "predict"; side: ChoiceSide }
  | { type: "choose"; side: ChoiceSide }
  | { type: "next" }
  | { type: "rematch" }
  | { type: "leave" };

export interface RoomIdentity {
  seat: DuelSeat;
  token: string;
}

export type RoomErrorCode =
  | "room_full"
  | "bad_request"
  | "invalid_token"
  | "room_missing"
  | "server_error";

export type ServerRoomMessage =
  | { type: "state"; state: DuelState; you: RoomIdentity }
  | { type: "error"; code: RoomErrorCode; message: string };

export const ROOM_CLOSE_FULL = 4001;
export const ROOM_CLOSE_REPLACED = 4003;

export function parseClientRoomMessage(raw: unknown): ClientRoomMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  switch (value.type) {
    case "predict":
      return isChoiceSide(value.side)
        ? { type: "predict", side: value.side }
        : null;
    case "choose":
      return isChoiceSide(value.side)
        ? { type: "choose", side: value.side }
        : null;
    case "next":
      return { type: "next" };
    case "rematch":
      return { type: "rematch" };
    case "leave":
      return { type: "leave" };
    default:
      return null;
  }
}

export function parseServerRoomMessage(raw: unknown): ServerRoomMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (value.type === "state") {
    if (!value.state || typeof value.state !== "object") return null;
    if (!value.you || typeof value.you !== "object") return null;
    const you = value.you as Record<string, unknown>;
    if (!isDuelSeat(you.seat) || typeof you.token !== "string") return null;
    return {
      type: "state",
      state: value.state as DuelState,
      you: { seat: you.seat, token: you.token },
    };
  }
  if (value.type === "error" && typeof value.message === "string") {
    const code = value.code;
    if (
      code === "room_full" ||
      code === "bad_request" ||
      code === "invalid_token" ||
      code === "room_missing" ||
      code === "server_error"
    ) {
      return { type: "error", code, message: value.message };
    }
  }
  return null;
}

export function roomSocketUrl(
  origin: string,
  code: string,
  name: string,
  token: string | null,
): string {
  const wsOrigin = origin.replace(/^http:/, "ws:").replace(/^https:/, "wss:");
  const params = new URLSearchParams();
  params.set("name", name);
  if (token) {
    params.set("token", token);
  }
  return `${wsOrigin}/api/room/${encodeURIComponent(code)}?${params.toString()}`;
}
