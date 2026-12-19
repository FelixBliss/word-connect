export type FriendRoomRole = "host" | "guest";
export type FriendRoomSettings = {
  entryName: string;
  hostName: string;
  hostTurnSeconds: 10 | 15;
  guestTurnSeconds: 10 | 15;
  requiredCount: 2 | 4 | 6;
};
export type FriendRoomStatus = {
  status: "host-online" | "host-away" | "ended";
  guestConnected?: boolean;
  settings?: FriendRoomSettings;
};
export type FriendRoomEnvelope =
  | { type: "connected"; role: FriendRoomRole; guestToken?: string; settings: FriendRoomSettings; snapshot: unknown; hostOnline: boolean }
  | { type: "presence"; hostOnline: boolean; guestOnline: boolean }
  | { type: "event"; event: Record<string, unknown>; from: FriendRoomRole }
  | { type: "room-ended" };

export type FriendRoomConnection = {
  socket: WebSocket;
  ready: Promise<Extract<FriendRoomEnvelope, { type: "connected" }>>;
  send: (event: Record<string, unknown>) => boolean;
  close: () => void;
};

function apiUrl(baseUrl: string, path: string): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) throw new Error("Friend room service URL must use HTTPS.");
  return base + path;
}

async function responseJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(body.error || "The friend room service is unavailable.");
  return body as T;
}

export async function createFriendRoom(baseUrl: string, settings: FriendRoomSettings): Promise<{ code: string; hostToken: string; settings: FriendRoomSettings }> {
  const response = await fetch(apiUrl(baseUrl, "/api/rooms"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(settings),
  });
  return responseJson(response);
}

export async function getFriendRoomStatus(baseUrl: string, code: string): Promise<FriendRoomStatus> {
  const response = await fetch(apiUrl(baseUrl, "/api/rooms/" + encodeURIComponent(code)), { cache: "no-store" });
  return responseJson(response);
}

export async function endFriendRoom(baseUrl: string, code: string, hostToken: string): Promise<void> {
  const response = await fetch(apiUrl(baseUrl, "/api/rooms/" + encodeURIComponent(code) + "/end"), {
    method: "POST",
    headers: { authorization: "Bearer " + hostToken },
  });
  await responseJson<{ status: string }>(response);
}

export function connectFriendRoom(
  baseUrl: string,
  code: string,
  role: FriendRoomRole,
  token: string,
): FriendRoomConnection {
  const httpUrl = apiUrl(baseUrl, "/api/rooms/" + encodeURIComponent(code) + "/connect?role=" + role);
  const wsUrl = httpUrl.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
  const socket = new WebSocket(wsUrl);
  let authenticated = false;
  let connectedResolve: (value: Extract<FriendRoomEnvelope, { type: "connected" }>) => void = () => {};
  let connectedReject: (reason: Error) => void = () => {};
  const ready = new Promise<Extract<FriendRoomEnvelope, { type: "connected" }>>((resolve, reject) => {
    connectedResolve = resolve;
    connectedReject = reject;
  });
  socket.addEventListener("open", () => {
    socket.send(JSON.stringify({ type: "auth", token }));
  }, { once: true });
  socket.addEventListener("message", (message) => {
    if (typeof message.data !== "string") return;
    let envelope: FriendRoomEnvelope;
    try { envelope = JSON.parse(message.data) as FriendRoomEnvelope; } catch { return; }
    if (envelope.type === "connected") {
      authenticated = true;
      connectedResolve(envelope);
    }
  });
  socket.addEventListener("error", () => {
    if (!authenticated) connectedReject(new Error("Could not connect to the friend room. Check your internet connection."));
  });
  socket.addEventListener("close", (event) => {
    if (!authenticated) connectedReject(new Error(event.reason || "The friend room connection closed before authentication."));
  });
  return {
    socket,
    ready,
    send: (event) => {
      if (!authenticated || socket.readyState !== WebSocket.OPEN) return false;
      try { socket.send(JSON.stringify(event)); return true; } catch { return false; }
    },
    close: () => socket.close(1000, "Player left the room"),
  };
}
