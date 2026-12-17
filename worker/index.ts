import { generateRoomCode, normalizeRoomCode } from "../src/game/duel";

export { Room } from "./room";

export interface Env {
  ROOM: DurableObjectNamespace<import("./room").Room>;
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/rooms") {
      if (request.method !== "POST") {
        return json(
          { error: "method_not_allowed", message: "Use POST to create a room." },
          405,
        );
      }
      return json({ code: generateRoomCode() }, 201);
    }

    const roomMatch = /^\/api\/room\/([^/]+)$/.exec(url.pathname);
    if (roomMatch) {
      const code = normalizeRoomCode(roomMatch[1] ?? "");
      if (!code) {
        return json(
          {
            error: "invalid_room_code",
            message: "That room code is not valid.",
          },
          400,
        );
      }
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return json(
          { error: "upgrade_required", message: "Connect with a WebSocket." },
          426,
        );
      }
      return env.ROOM.get(env.ROOM.idFromName(code)).fetch(request);
    }

    return json({ error: "not_found", message: "Not found." }, 404);
  },
} satisfies ExportedHandler<Env>;
