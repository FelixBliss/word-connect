export interface Env {
  FRIEND_ROOMS: DurableObjectNamespace;
  ALLOWED_ORIGINS?: string;
}

type RoomSettings = {
  entryName: string;
  hostName: string;
  hostTurnSeconds: 10 | 15;
  guestTurnSeconds: 10 | 15;
  requiredCount: 2 | 4 | 6;
};

type RoomRecord = {
  code: string;
  hostToken: string;
  guestToken: string | null;
  settings: RoomSettings;
  createdAt: number;
  ended: boolean;
  snapshot: unknown;
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_MESSAGE_BYTES = 64_000;
const randomToken = (bytes = 24) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (v) => v.toString(16).padStart(2, "0")).join("");
const roomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => CODE_ALPHABET[v % CODE_ALPHABET.length]).join("");
const json = (data: unknown, status = 200, headers: HeadersInit = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
});

function cors(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get("Origin");
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  return origin && allowed.includes(origin)
    ? { "access-control-allow-origin": origin, "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type,authorization", vary: "Origin" }
    : {};
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean);
    if (origin && !allowed.includes(origin)) return json({ error: "Origin not allowed." }, 403);
    const headers = cors(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const url = new URL(request.url);

    if (url.pathname === "/api/rooms" && request.method === "POST") {
      let body: Partial<RoomSettings>;
      try { body = await request.json() as Partial<RoomSettings>; } catch { return json({ error: "Invalid room request." }, 400, headers); }
      if (typeof body.entryName !== "string" || !body.entryName.trim() || body.entryName.length > 32
        || typeof body.hostName !== "string" || body.hostName.length > 12
        || ![10, 15].includes(body.hostTurnSeconds ?? 0)
        || ![10, 15].includes(body.guestTurnSeconds ?? 0)
        || ![2, 4, 6].includes(body.requiredCount ?? 0)) return json({ error: "Invalid room settings." }, 400, headers);

      const settings: RoomSettings = {
        entryName: body.entryName.trim(), hostName: body.hostName.trim() || "Host",
        hostTurnSeconds: body.hostTurnSeconds as 10 | 15,
        guestTurnSeconds: body.guestTurnSeconds as 10 | 15,
        requiredCount: body.requiredCount as 2 | 4 | 6,
      };
      for (let attempt = 0; attempt < 3; attempt++) {
        const code = roomCode();
        const stub = env.FRIEND_ROOMS.get(env.FRIEND_ROOMS.idFromName(code));
        const hostToken = randomToken();
        const created = await stub.fetch("https://room.internal/create", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ code, hostToken, settings, createdAt: Date.now() }),
        });
        if (created.status === 409) continue;
        if (!created.ok) return json({ error: "Could not create the room." }, 503, headers);
        return json({ code, hostToken, settings }, 201, headers);
      }
      return json({ error: "Could not allocate a room. Retry." }, 503, headers);
    }

    const match = url.pathname.match(/^\/api\/rooms\/([A-Z2-9]{6})(?:\/(status|connect|end))?$/);
    if (!match) return json({ error: "Not found." }, 404, headers);
    const code = match[1];
    const action = match[2] ?? "status";
    const stub = env.FRIEND_ROOMS.get(env.FRIEND_ROOMS.idFromName(code));
    if (action === "connect" && request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const forwarded = new Request("https://room.internal/connect" + url.search, request);
      return stub.fetch(forwarded);
    }
    if (action === "end" && request.method === "POST") {
      const response = await stub.fetch("https://room.internal/end", {
        method: "POST", headers: { authorization: request.headers.get("authorization") ?? "" },
      });
      return new Response(response.body, { status: response.status, headers: { ...Object.fromEntries(response.headers), ...headers } });
    }
    if (action === "status" && request.method === "GET") {
      const response = await stub.fetch("https://room.internal/status");
      return new Response(response.body, { status: response.status, headers: { ...Object.fromEntries(response.headers), ...headers } });
    }
    return json({ error: "Method not allowed." }, 405, headers);
  },
};

export class FriendRoomDurableObject {
  private readonly state: DurableObjectState;

  constructor(state: DurableObjectState, _env: Env) { this.state = state; }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/create" && request.method === "POST") {
      if (await this.state.storage.get<RoomRecord>("room")) return json({ error: "Room code collision." }, 409);
      const input = await request.json() as Omit<RoomRecord, "guestToken" | "ended" | "snapshot">;
      await this.state.storage.put("room", { ...input, guestToken: null, ended: false, snapshot: null } satisfies RoomRecord);
      return json({ status: "created" }, 201);
    }
    if (url.pathname === "/status") {
      const room = await this.state.storage.get<RoomRecord>("room");
      if (!room) return json({ error: "Room not found." }, 404);
      if (room.ended) return json({ status: "ended" }, 410);
      const sockets = this.state.getWebSockets();
      return json({
        status: sockets.some((socket) => socket.deserializeAttachment()?.role === "host") ? "host-online" : "host-away",
        guestConnected: sockets.some((socket) => socket.deserializeAttachment()?.role === "guest"),
        settings: room.settings,
      });
    }
    if (url.pathname === "/end" && request.method === "POST") {
      const room = await this.state.storage.get<RoomRecord>("room");
      const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
      if (!room || !token || token !== room.hostToken) return json({ error: "Not authorized." }, 403);
      room.ended = true;
      await this.state.storage.put("room", room);
      this.broadcast({ type: "room-ended" });
      for (const socket of this.state.getWebSockets()) socket.close(1000, "Room ended by host");
      return json({ status: "ended" });
    }
    if (url.pathname === "/connect" && request.headers.get("Upgrade")?.toLowerCase() === "websocket") return this.connect(url);
    return json({ error: "Not found." }, 404);
  }

  private async connect(url: URL): Promise<Response> {
    const room = await this.state.storage.get<RoomRecord>("room");
    if (!room || room.ended) return json({ error: "This room has ended." }, 410);
    const role = url.searchParams.get("role");
    if (role !== "host" && role !== "guest") return json({ error: "Invalid room role." }, 400);
    // Authenticate in the first WebSocket frame: browsers cannot set Authorization
    // headers on WebSocket handshakes, and credentials must not leak into URL logs.
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.state.acceptWebSocket(server, [role]);
    server.serializeAttachment({ role, authenticated: false });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const room = await this.state.storage.get<RoomRecord>("room");
    if (!room || room.ended) { socket.close(1000, "Room ended"); return; }
    const raw = typeof message === "string" ? message : new TextDecoder().decode(message);
    if (new TextEncoder().encode(raw).byteLength > MAX_MESSAGE_BYTES) { socket.close(1009, "Message too large"); return; }
    let event: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      event = parsed as Record<string, unknown>;
    } catch { return; }
    const attachment = socket.deserializeAttachment() as { role?: string; authenticated?: boolean } | null;
    if (!attachment?.authenticated) {
      if (event.type !== "auth" || (attachment?.role !== "host" && attachment?.role !== "guest") || typeof event.token !== "string") {
        socket.close(1008, "Authenticate before sending room events");
        return;
      }
      if (attachment.role === "host" && event.token !== room.hostToken) {
        socket.close(1008, "Invalid host token");
        return;
      }
      if (attachment.role === "guest" && room.guestToken && event.token !== room.guestToken) {
        socket.close(1008, "Invalid guest token");
        return;
      }
      if (attachment.role === "guest" && !room.guestToken) {
        room.guestToken = randomToken();
        await this.state.storage.put("room", room);
      }
      socket.serializeAttachment({ role: attachment.role, authenticated: true });
      socket.send(JSON.stringify({
        type: "connected", role: attachment.role,
        guestToken: attachment.role === "guest" ? room.guestToken : undefined,
        settings: room.settings, snapshot: room.snapshot,
        hostOnline: this.state.getWebSockets().some((candidate) => candidate !== socket && candidate.deserializeAttachment()?.role === "host"),
      }));
      this.broadcastPresence();
      return;
    }
    if (event.type === "snapshot") {
      room.snapshot = event.state;
      await this.state.storage.put("room", room);
    }
    this.broadcast({ type: "event", event, from: attachment.role ?? "unknown" }, socket);
  }

  async webSocketClose(): Promise<void> { this.broadcastPresence(); }
  async webSocketError(): Promise<void> { this.broadcastPresence(); }

  private broadcast(value: unknown, except?: WebSocket): void {
    const payload = JSON.stringify(value);
    for (const socket of this.state.getWebSockets()) {
      if (socket !== except && socket.readyState === WebSocket.OPEN) {
        try { socket.send(payload); } catch { /* socket is closing */ }
      }
    }
  }

  private broadcastPresence(): void {
    const sockets = this.state.getWebSockets();
    this.broadcast({
      type: "presence",
      hostOnline: sockets.some((socket) => socket.deserializeAttachment()?.role === "host"),
      guestOnline: sockets.some((socket) => socket.deserializeAttachment()?.role === "guest"),
    });
  }
}
