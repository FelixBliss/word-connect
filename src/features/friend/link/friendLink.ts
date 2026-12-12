import { packCode, unpackCode } from "./code";
import { parseLinkMessage, type LinkMessage } from "./protocol";

/**
 * Direct connection between two browsers for Friend Link. There is no game server: the two
 * players exchange one code each (host offer, then guest reply) and the phones connect directly.
 * The public STUN address only helps each phone discover their network address.
 */

const STUN_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
const TURN_CREDENTIALS_URL = "/api/turn-credentials";
const TURN_FETCH_TIMEOUT_MS = 5000;

/** Accept only valid TURN entries from the same-origin credentials endpoint. */
export function normalizeIceServers(value: unknown): RTCIceServer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): RTCIceServer[] => {
    if (!entry || typeof entry !== "object") return [];
    const candidate = entry as { urls?: unknown; username?: unknown; credential?: unknown };
    const urls = Array.isArray(candidate.urls) ? candidate.urls : [candidate.urls];
    const turnUrls = urls.filter((url): url is string =>
      typeof url === "string" && /^(turn|turns):/i.test(url)
    );
    if (turnUrls.length === 0 || typeof candidate.username !== "string"
      || typeof candidate.credential !== "string" || !candidate.username || !candidate.credential) return [];
    return [{ urls: turnUrls, username: candidate.username, credential: candidate.credential }];
  });
}

/** Fetch short-lived TURN credentials; STUN remains available if relay credentials are not configured. */
export async function loadIceServers(fetcher: typeof fetch = fetch): Promise<RTCIceServer[]> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), TURN_FETCH_TIMEOUT_MS);
  try {
    const response = await fetcher(TURN_CREDENTIALS_URL, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) return STUN_SERVERS;
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object") return STUN_SERVERS;
    const turnServers = normalizeIceServers((payload as { iceServers?: unknown }).iceServers);
    return [...STUN_SERVERS, ...turnServers];
  } catch {
    return STUN_SERVERS;
  } finally {
    window.clearTimeout(timeout);
  }
}
const ICE_TIMEOUT_MS = 12000;
const OPEN_TIMEOUT_MS = 20000;
const PING_INTERVAL_MS = 3000;
const SILENCE_LIMIT_MS = 10000;

type SdpPayload = { k: "offer" | "reply"; sdp: string };

async function waitForIce(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === "complete") return;
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timer);
      pc.removeEventListener("icegatheringstatechange", done);
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Could not prepare the connection code. Check your network and try again."));
    }, ICE_TIMEOUT_MS);
    const done = () => {
      if (pc.iceGatheringState !== "complete") return;
      cleanup();
      resolve();
    };
    pc.addEventListener("icegatheringstatechange", done);
    done();
  });
}

async function readCode(code: string, expected: SdpPayload["k"]): Promise<string> {
  const text = await unpackCode(code);
  if (!text) throw new Error("That code is not valid. Copy the whole code and try again.");
  let payload: unknown;
  try { payload = JSON.parse(text); } catch { throw new Error("That code is not valid. Copy the whole code and try again."); }
  const candidate = payload as Partial<SdpPayload>;
  if (candidate.k !== expected || typeof candidate.sdp !== "string") {
    throw new Error(expected === "offer" ? "That is a reply code. Paste the host's code instead." : "That is a host code. Paste your friend's reply instead.");
  }
  return candidate.sdp;
}

export class FriendLink {
  private channel: RTCDataChannel | null = null;
  private messageHandler: ((message: LinkMessage) => void) | null = null;
  private queue: LinkMessage[] = [];
  private closeHandler: (() => void) | null = null;
  private closedNotified = false;
  private heartbeat: number | null = null;
  private lastSeen = 0;
  private readonly pc: RTCPeerConnection;

  private constructor(pc: RTCPeerConnection) {
    this.pc = pc;
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed" || pc.connectionState === "disconnected") this.notifyClosed();
    };
  }

  static async host(): Promise<{ link: FriendLink; code: string }> {
    const pc = new RTCPeerConnection({ iceServers: await loadIceServers() });
    const link = new FriendLink(pc);
    try {
      link.attach(pc.createDataChannel("friend-link", { ordered: true }));
      await pc.setLocalDescription(await pc.createOffer());
      await waitForIce(pc);
      const payload: SdpPayload = { k: "offer", sdp: pc.localDescription?.sdp ?? "" };
      return { link, code: await packCode(JSON.stringify(payload)) };
    } catch (error) {
      link.close();
      throw error;
    }
  }

  static async join(hostCode: string): Promise<{ link: FriendLink; code: string }> {
    const sdp = await readCode(hostCode, "offer");
    const pc = new RTCPeerConnection({ iceServers: await loadIceServers() });
    const link = new FriendLink(pc);
    try {
      pc.ondatachannel = (event) => link.attach(event.channel);
      await pc.setRemoteDescription({ type: "offer", sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await waitForIce(pc);
      const payload: SdpPayload = { k: "reply", sdp: pc.localDescription?.sdp ?? "" };
      return { link, code: await packCode(JSON.stringify(payload)) };
    } catch (error) {
      link.close();
      throw error;
    }
  }

  async acceptReply(replyCode: string): Promise<void> {
    const sdp = await readCode(replyCode, "reply");
    await this.pc.setRemoteDescription({ type: "answer", sdp });
  }

  /** Resolves once the data channel is open, or rejects promptly when it closes or times out. */
  waitForOpen(): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => finish(new Error("The friend did not connect in time. Check that both codes were pasted.")), OPEN_TIMEOUT_MS);
      const cleanup = () => {
        window.clearTimeout(timer);
        window.clearInterval(poll);
        this.pc.removeEventListener("connectionstatechange", check);
      };
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error);
        else resolve();
      };
      const check = () => {
        const channel = this.channel;
        if (channel?.readyState === "open") {
          finish();
          return;
        }
        if (this.closedNotified || channel?.readyState === "closed" || this.pc.connectionState === "failed" || this.pc.connectionState === "closed") {
          finish(new Error("The connection could not be made. Try again, or check that both phones are online."));
        }
      };
      const poll = window.setInterval(check, 100);
      this.pc.addEventListener("connectionstatechange", check);
      check();
    });
  }

  send(message: LinkMessage): boolean {
    if (this.channel?.readyState !== "open") return false;
    this.channel.send(JSON.stringify(message));
    return true;
  }

  onMessage(handler: (message: LinkMessage) => void): () => void {
    this.messageHandler = handler;
    queueMicrotask(() => this.flush());
    return () => {
      if (this.messageHandler === handler) this.messageHandler = null;
    };
  }

  private flush(): void {
    while (this.messageHandler && this.queue.length > 0) {
      const message = this.queue.shift();
      if (message) this.messageHandler(message);
    }
  }

  onClose(handler: () => void): () => void {
    this.closeHandler = handler;
    if (this.closedNotified) handler();
    return () => {
      if (this.closeHandler === handler) this.closeHandler = null;
    };
  }

  close(): void {
    this.stopHeartbeat();
    this.channel?.close();
    this.pc.close();
    this.closedNotified = true;
  }

  private attach(channel: RTCDataChannel): void {
    this.channel = channel;
    channel.onopen = () => this.startHeartbeat();
    if (channel.readyState === "open") this.startHeartbeat();
    channel.onmessage = (event) => {
      let raw: unknown;
      try { raw = JSON.parse(String(event.data)); } catch { return; }
      const message = parseLinkMessage(raw);
      if (!message) return;
      this.lastSeen = Date.now();
      if (message.t === "ping") return;
      if (this.messageHandler) this.messageHandler(message);
      else this.queue.push(message);
    };
    channel.onclose = () => this.notifyClosed();
  }

  private startHeartbeat(): void {
    if (this.heartbeat !== null) return;
    this.lastSeen = Date.now();
    this.heartbeat = window.setInterval(() => {
      if (Date.now() - this.lastSeen > SILENCE_LIMIT_MS) {
        this.notifyClosed();
        return;
      }
      this.send({ t: "ping" });
    }, PING_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeat !== null) window.clearInterval(this.heartbeat);
    this.heartbeat = null;
  }

  private notifyClosed(): void {
    if (this.closedNotified) return;
    this.closedNotified = true;
    this.stopHeartbeat();
    this.closeHandler?.();
  }
}