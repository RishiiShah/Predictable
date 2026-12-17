import {
  normalizePlayerName,
  normalizeRoomCode,
  type DuelSeat,
  type DuelState,
} from "../game/duel";
import {
  parseServerRoomMessage,
  ROOM_CLOSE_FULL,
  ROOM_CLOSE_REPLACED,
  roomSocketUrl,
  type ClientRoomMessage,
  type RoomIdentity,
} from "../game/protocol";
import type { ChoiceSide } from "../game/types";

const SEAT_KEY_PREFIX = "predictable.room.seat.v1.";
const NAME_KEY = "predictable.player.name.v1";

type StorageKind = "session" | "local";

export interface StoredRoomSeat {
  token: string;
  seat: DuelSeat;
  name: string;
}

const memoryValues = new Map<string, string>();

function getStorage(kind: StorageKind): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

function readValue(kind: StorageKind, key: string): string | null {
  const storage = getStorage(kind);
  if (storage) {
    try {
      const value = storage.getItem(key);
      if (value !== null) return value;
    } catch {
      // Fall through to the in-memory copy.
    }
  }
  return memoryValues.get(`${kind}:${key}`) ?? null;
}

function writeValue(kind: StorageKind, key: string, value: string): void {
  const memoryKey = `${kind}:${key}`;
  const storage = getStorage(kind);
  if (storage) {
    try {
      storage.setItem(key, value);
      memoryValues.delete(memoryKey);
      return;
    } catch {
      // Fall through to the in-memory copy.
    }
  }
  memoryValues.set(memoryKey, value);
}

function removeValue(kind: StorageKind, key: string): void {
  memoryValues.delete(`${kind}:${key}`);
  const storage = getStorage(kind);
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // Nothing else to clear.
    }
  }
}

function seatKey(code: string): string {
  return `${SEAT_KEY_PREFIX}${code}`;
}

function parseStoredSeat(raw: string | null): StoredRoomSeat | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (
      typeof value.token === "string" &&
      value.token.length > 0 &&
      (value.seat === 1 || value.seat === 2) &&
      typeof value.name === "string"
    ) {
      return { token: value.token, seat: value.seat, name: value.name };
    }
  } catch {
    // Invalid storage data is ignored.
  }
  return null;
}

export function loadSessionSeat(code: string): StoredRoomSeat | null {
  return parseStoredSeat(readValue("session", seatKey(code)));
}

export function loadBackupSeat(code: string): StoredRoomSeat | null {
  return parseStoredSeat(readValue("local", seatKey(code)));
}

export function saveRoomSeat(code: string, seat: StoredRoomSeat): void {
  const serialized = JSON.stringify(seat);
  writeValue("session", seatKey(code), serialized);
  writeValue("local", seatKey(code), serialized);
}

export function clearRoomSeat(code: string): void {
  removeValue("session", seatKey(code));
  removeValue("local", seatKey(code));
}

export function loadSavedPlayerName(): string {
  return readValue("local", NAME_KEY) ?? "";
}

export function savePlayerName(rawName: string): void {
  if (!rawName.trim()) return;
  writeValue("local", NAME_KEY, normalizePlayerName(rawName));
}

export class RoomApiError extends Error {}

export async function createRoomRequest(): Promise<string> {
  let response: Response;
  try {
    response = await fetch("/api/rooms", {
      method: "POST",
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new RoomApiError(
      "Can't reach the room server. Online play needs the Cloudflare Worker deployment.",
    );
  }
  if (!response.ok) {
    throw new RoomApiError(
      response.status === 404 || response.status === 405 || response.status === 501
        ? "Online play is not enabled on this host. Deploy the Worker to create rooms."
        : "Could not create a room. Try again shortly.",
    );
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new RoomApiError("The room server sent an invalid response.");
  }
  const rawCode =
    data && typeof data === "object" && "code" in data
      ? (data as { code?: unknown }).code
      : null;
  const code = typeof rawCode === "string" ? normalizeRoomCode(rawCode) : null;
  if (!code) {
    throw new RoomApiError("The room server sent an invalid room code.");
  }
  return code;
}

export type RoomConnectionStatus =
  | "connecting"
  | "reconnecting"
  | "connected"
  | "unavailable"
  | "closed";

export interface RoomConnectionHandlers {
  onStatus: (status: RoomConnectionStatus) => void;
  onState: (state: DuelState, identity: RoomIdentity) => void;
  onError: (message: string) => void;
}

export interface RoomConnection {
  predict: (side: ChoiceSide) => boolean;
  choose: (side: ChoiceSide) => boolean;
  next: () => boolean;
  rematch: () => boolean;
  leave: () => void;
  close: () => void;
  retry: () => void;
}

export interface ConnectRoomOptions {
  code: string;
  name: string;
}

export function connectRoom(
  options: ConnectRoomOptions,
  handlers: RoomConnectionHandlers,
): RoomConnection {
  const code = options.code;
  const initialName = normalizePlayerName(options.name);
  const sessionSeat = loadSessionSeat(code);
  const backupSeat = loadBackupSeat(code);
  let currentToken: string | null =
    sessionSeat?.token ?? backupSeat?.token ?? null;
  let socket: WebSocket | null = null;
  let attemptedWithToken = currentToken !== null;
  let everOpened = false;
  let hasState = false;
  let attempts = 0;
  let closedByUs = false;
  let fatal = false;
  let lastStatus: RoomConnectionStatus | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const setStatus = (status: RoomConnectionStatus): void => {
    if (status === lastStatus) return;
    lastStatus = status;
    handlers.onStatus(status);
  };

  const send = (message: ClientRoomMessage): boolean => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    try {
      socket.send(JSON.stringify(message));
      return true;
    } catch {
      return false;
    }
  };

  const clearReconnectTimer = (): void => {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const scheduleReconnect = (): void => {
    if (closedByUs || fatal) return;
    setStatus("reconnecting");
    const delay = Math.min(500 * 2 ** attempts, 5000);
    attempts += 1;
    clearReconnectTimer();
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      openSocket();
    }, delay);
  };

  const handleFatal = (ws: WebSocket, message: string): void => {
    fatal = true;
    closedByUs = true;
    clearReconnectTimer();
    if (socket === ws) socket = null;
    handlers.onError(message);
    setStatus("closed");
    try {
      ws.close();
    } catch {
      // The socket may already be closed.
    }
  };

  const openSocket = (): void => {
    if (closedByUs || fatal) return;
    clearReconnectTimer();
    if (!hasState) {
      setStatus(everOpened ? "reconnecting" : "connecting");
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(
        roomSocketUrl(window.location.origin, code, initialName, currentToken),
      );
    } catch {
      if (!everOpened) {
        setStatus("unavailable");
        handlers.onError("Online play needs a WebSocket connection.");
      } else {
        scheduleReconnect();
      }
      return;
    }
    socket = ws;

    ws.addEventListener("message", (event) => {
      if (socket !== ws) return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(event.data));
      } catch {
        return;
      }
      const message = parseServerRoomMessage(parsed);
      if (!message) return;

      if (message.type === "error") {
        if (message.code === "room_full" && !attemptedWithToken) {
          const backup = loadBackupSeat(code);
          if (backup) {
            currentToken = backup.token;
            attemptedWithToken = true;
            if (socket === ws) socket = null;
            try {
              ws.close();
            } catch {
              // Already closed.
            }
            openSocket();
            return;
          }
        }
        handleFatal(ws, message.message);
        return;
      }

      everOpened = true;
      hasState = true;
      attempts = 0;
      currentToken = message.you.token;
      const player = message.state.players[message.you.seat];
      saveRoomSeat(code, {
        token: message.you.token,
        seat: message.you.seat,
        name: player?.name ?? initialName,
      });
      setStatus("connected");
      handlers.onState(message.state, message.you);
    });

    ws.addEventListener("open", () => {
      if (socket !== ws) return;
      everOpened = true;
    });

    ws.addEventListener("error", () => {
      // The close event handles recovery.
    });

    ws.addEventListener("close", (event) => {
      if (socket !== ws) return;
      socket = null;
      if (closedByUs || fatal) return;

      if (event.code === ROOM_CLOSE_FULL) {
        handleFatal(
          ws,
          "That room already has two players. Ask your friend for a new room link.",
        );
        return;
      }
      if (event.code === ROOM_CLOSE_REPLACED) {
        handleFatal(ws, "Your seat was opened in another tab.");
        return;
      }
      if (!hasState) {
        if (!everOpened) {
          setStatus("unavailable");
          handlers.onError(
            "Can't reach the room server. Online play needs the Cloudflare Worker deployment.",
          );
        } else {
          setStatus("unavailable");
          handlers.onError("The room server closed the connection.");
        }
        return;
      }
      scheduleReconnect();
    });
  };

  openSocket();

  return {
    predict: (side) => send({ type: "predict", side }),
    choose: (side) => send({ type: "choose", side }),
    next: () => send({ type: "next" }),
    rematch: () => send({ type: "rematch" }),
    leave: () => {
      closedByUs = true;
      fatal = true;
      clearReconnectTimer();
      const active = socket;
      socket = null;
      if (active) {
        try {
          if (active.readyState === WebSocket.OPEN) {
            active.send(JSON.stringify({ type: "leave" } satisfies ClientRoomMessage));
          }
          active.close(1000, "leave");
        } catch {
          // The socket may already be closed.
        }
      }
      clearRoomSeat(code);
      setStatus("closed");
    },
    close: () => {
      closedByUs = true;
      clearReconnectTimer();
      const active = socket;
      socket = null;
      if (active) {
        try {
          active.close();
        } catch {
          // The socket may already be closed.
        }
      }
    },
    retry: () => {
      closedByUs = false;
      fatal = false;
      everOpened = false;
      hasState = false;
      lastStatus = null;
      attempts = 0;
      openSocket();
    },
  };
}
