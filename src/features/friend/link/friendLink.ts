import { parseLinkMessage, parseLinkPayload, type LinkMessage } from "./protocol";
import { FRIEND_SAFETY_KEY, isPeerBlocked, parseFriendSafety } from "../safety";

/**
 * PeerJS supplies lightweight signalling for named invitations. Once connected, match and
 * gameplay messages travel over the direct WebRTC data channel between the two browsers.
 */

const OPEN_TIMEOUT_MS = 20000;

/** Longest wait for any candidate at all before the code is reported as impossible to prepare. */
const ICE_TIMEOUT_MS = 25000;
/** After the first candidate, how long to keep waiting for a STUN-discovered (public) candidate. */
const REFLEXIVE_GRACE_MS = 6000;
/** Quiet time after a public candidate arrives before the code is considered complete. */
const QUIET_AFTER_REFLEXIVE_MS = 750;

type GatherPeer = Pick<RTCPeerConnection, "iceGatheringState" | "addEventListener" | "removeEventListener" | "localDescription">;

/**
 * Waits until the local description carries usable ICE candidates. The code is a single
 * non-trickle blob, so it must contain real candidates, but some browsers (notably headless
 * Chromium on CI runners and some mobile stacks) never report `iceGatheringState === "complete"`
 * even though every candidate has been gathered. Finishing is therefore allowed when:
 *  - gathering reports complete (or the end-of-candidates event fires), or
 *  - a public (server-reflexive/relay) candidate has arrived and no more follow quickly, or
 *  - the grace period after the first candidate elapses with at least one real candidate.
 * Candidates are never invented: if none were gathered the wait fails.
 */
export function waitForIce(pc: GatherPeer, timing = { timeoutMs: ICE_TIMEOUT_MS, graceMs: REFLEXIVE_GRACE_MS, quietMs: QUIET_AFTER_REFLEXIVE_MS }): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    let candidates = 0;
    let settled = false;
    let graceTimer: ReturnType<typeof setTimeout> | null = null;
    let quietTimer: ReturnType<typeof setTimeout> | null = null;
    const hardTimer = setTimeout(() => {
      if (candidates > 0) finish();
      else finish(new Error("Could not prepare the connection code. Check your network and try again."));
    }, timing.timeoutMs);
    const cleanup = () => {
      clearTimeout(hardTimer);
      if (graceTimer !== null) clearTimeout(graceTimer);
      if (quietTimer !== null) clearTimeout(quietTimer);
      pc.removeEventListener("icegatheringstatechange", onState);
      pc.removeEventListener("icecandidate", onCandidate as EventListener);
    };
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === "complete") finish();
    };
    const note = (text: string) => {
      candidates += 1;
      if (graceTimer === null) graceTimer = setTimeout(() => finish(), timing.graceMs);
      if (/ typ (srflx|relay) /.test(text)) {
        if (quietTimer !== null) clearTimeout(quietTimer);
        quietTimer = setTimeout(() => finish(), timing.quietMs);
      }
    };
    const onCandidate = (event: RTCPeerConnectionIceEvent) => {
      if (!event.candidate) { finish(); return; } // end-of-candidates
      note(event.candidate.candidate ?? "");
    };
    pc.addEventListener("icegatheringstatechange", onState);
    pc.addEventListener("icecandidate", onCandidate as EventListener);
    // Gathering starts inside setLocalDescription, so candidates may already be in the SDP.
    for (const line of (pc.localDescription?.sdp ?? "").split(/\r?\n/)) {
      if (line.startsWith("a=candidate:")) note(line.slice(2));
    }
  });
}

type MediaCallLike = {
  answer(stream: MediaStream): void;
  close(): void;
  on(event: "stream", handler: (stream: MediaStream) => void): void;
  on(event: "close" | "error", handler: () => void): void;
};

type PeerDataConnectionLike = {
  open: boolean;
  peer: string;
  on(event: "open", handler: () => void): void;
  on(event: "data", handler: (data: unknown) => void): void;
  on(event: "close", handler: () => void): void;
  on(event: "error", handler: (error: unknown) => void): void;
  send(data: unknown): void;
  close(): void;
};

type PeerClientLike = {
  id: string;
  open: boolean;
  on(event: "open", handler: (id: string) => void): void;
  on(event: "connection", handler: (connection: PeerDataConnectionLike) => void): void;
  on(event: "call", handler: (call: MediaCallLike) => void): void;
  on(event: "error", handler: (error: { type?: string; message?: string }) => void): void;
  on(event: "disconnected", handler: (currentId: string) => void): void;
  connect(peerId: string, options?: { reliable?: boolean }): PeerDataConnectionLike;
  call(peerId: string, stream: MediaStream): MediaCallLike;
  destroy(): void;
  reconnect(): void;
};

type PeerConstructor = new (id?: string, options?: { debug?: number }) => PeerClientLike;

declare global {
  interface Window {
    Peer?: PeerConstructor;
  }
}

let peerLoadPromise: Promise<PeerConstructor> | null = null;

async function makePeer(peerId?: string): Promise<PeerClientLike> {
  if (window.Peer) return new window.Peer(peerId, { debug: 0 });
  if (!peerLoadPromise) {
    peerLoadPromise = new Promise<PeerConstructor>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js";
      script.async = true;
      script.crossOrigin = "anonymous";
      script.onload = () => window.Peer
        ? resolve(window.Peer)
        : reject(new Error("Online rooms could not load. Check your internet connection and try again."));
      script.onerror = () => reject(new Error("Could not load the online room service. Check your internet connection and retry."));
      document.head.append(script);
    });
  }
  const pending = peerLoadPromise;
  try {
    const Peer = await pending;
    return new Peer(peerId, { debug: 0 });
  } catch (error) {
    if (peerLoadPromise === pending) peerLoadPromise = null;
    throw error;
  }
}

function peerError(error: { type?: string; message?: string }): Error {
  if (error.type === "unavailable-id") return new Error("This saved room is already active elsewhere. Close its other host session and retry.");
  if (error.type === "peer-unavailable") return new Error("The host is not online or this invitation has ended. Ask for an active invitation link.");
  if (error.type === "network" || error.type === "server-error") return new Error("The room service is temporarily unavailable. Check your connection and retry.");
  return new Error(error.message || "Could not connect to the room service.");
}

async function waitForPeerOpen(peer: PeerClientLike): Promise<string> {
  if (peer.open && peer.id) return peer.id;
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => finish(new Error("The room service did not respond. Try again.")), 25000);
    const finish = (error?: Error, id?: string) => {
      window.clearTimeout(timer);
      if (error) reject(error);
      else resolve(id ?? peer.id);
    };
    peer.on("open", (id) => finish(undefined, id));
    peer.on("error", (error) => finish(peerError(error)));
  });
}

async function waitForConnectionOpen(connection: PeerDataConnectionLike): Promise<void> {
  if (connection.open) return;
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => finish(new Error("The host did not accept the connection. Check that the host is online.")), OPEN_TIMEOUT_MS);
    const finish = (error?: Error) => {
      window.clearTimeout(timer);
      if (error) reject(error);
      else resolve();
    };
    connection.on("open", () => finish());
    connection.on("error", () => finish(new Error("The room connection failed. Try opening the invitation again.")));
    connection.on("close", () => finish(new Error("The host closed this room before the match started.")));
  });
}

/** A saved, named invitation. The host peer remains active between games and across rematches. */
export class FriendRoom {
  readonly id: string;
  private readonly peer: PeerClientLike;
  private handler: ((link: FriendLink) => void) | null = null;
  private activeLink: FriendLink | null = null;
  private busy = false;
  private closed = false;

  private constructor(peer: PeerClientLike, id: string) {
    this.peer = peer;
    this.id = id;
    peer.on("connection", (connection) => {
      // Blocked PeerJS identities are rejected before a match is created.
      // This deny-list is device-local; it is not a substitute for server enforcement.
      let blocked = false;
      try {
        blocked = isPeerBlocked(parseFriendSafety(window.localStorage.getItem(FRIEND_SAFETY_KEY)), connection.peer);
      } catch { /* unavailable storage must not prevent ordinary invitations */ }
      if (blocked || this.closed || this.busy || !this.handler) {
        connection.close();
        return;
      }
      this.busy = true;
      const link = new FriendLink(connection, () => this.release(), this.peer, connection.peer);
      this.activeLink = link;
      this.handler(link);
    });
    peer.on("disconnected", () => {
      if (!this.closed) {
        try { peer.reconnect(); } catch { /* a refresh can restore the saved room ID */ }
      }
    });
  }

  static async create(peerId?: string): Promise<FriendRoom> {
    const peer = await makePeer(peerId);
    try {
      const id = await waitForPeerOpen(peer);
      return new FriendRoom(peer, id);
    } catch (error) {
      peer.destroy();
      throw error;
    }
  }

  onConnection(handler: (link: FriendLink) => void): void {
    this.handler = handler;
  }

  /** Release the current guest connection but keep the saved invitation available. */
  release(): void {
    this.busy = false;
    this.activeLink = null;
  }

  /** Explicitly end this invitation and its current connection. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.activeLink?.close();
    this.activeLink = null;
    this.handler = null;
    this.peer.destroy();
  }
}

/** One guest connection inside a named Friend Link invitation. */
export class FriendLink {
  private messageHandler: ((message: LinkMessage) => void) | null = null;
  private queue: LinkMessage[] = [];
  private closeHandlers = new Set<() => void>();
  private closed = false;
  private readonly connection: PeerDataConnectionLike;
  private readonly onClosed?: () => void;
  private readonly peer?: PeerClientLike;
  private readonly remotePeerId?: string;
  private incomingAudioHandler: ((call: { answer: (stream: MediaStream) => void; close: () => void; onStream: (handler: (stream: MediaStream) => void) => void; onClose: (handler: () => void) => void }) => void) | null = null;
  private audioCall: MediaCallLike | null = null;

  constructor(connection: PeerDataConnectionLike, onClosed?: () => void, peer?: PeerClientLike, remotePeerId?: string) {
    this.connection = connection;
    this.onClosed = onClosed;
    this.peer = peer;
    this.remotePeerId = remotePeerId;
    peer?.on("call", (call) => this.receiveAudioCall(call));
    connection.on("data", (data) => {
      const message = typeof data === "string" ? parseLinkPayload(data) : parseLinkMessage(data);
      if (!message || message.t === "ping") return;
      if (this.messageHandler) this.messageHandler(message);
      else this.queue.push(message);
    });
    connection.on("close", () => this.notifyClosed());
    connection.on("error", () => this.notifyClosed());
  }

  static async join(peerId: string): Promise<FriendLink> {
    const peer = await makePeer();
    try {
      await waitForPeerOpen(peer);
      const connection = peer.connect(peerId, { reliable: true });
      await waitForConnectionOpen(connection);
      return new FriendLink(connection, () => peer.destroy(), peer, peerId);
    } catch (error) {
      peer.destroy();
      throw error;
    }
  }

  async waitForOpen(): Promise<void> {
    await waitForConnectionOpen(this.connection);
  }

  onIncomingAudioCall(handler: (call: { answer: (stream: MediaStream) => void; close: () => void; onStream: (handler: (stream: MediaStream) => void) => void; onClose: (handler: () => void) => void }) => void): () => void {
    this.incomingAudioHandler = handler;
    return () => { this.incomingAudioHandler = null; };
  }

  receiveAudioCall(call: MediaCallLike): void {
    if (this.closed || this.audioCall || !this.incomingAudioHandler) {
      call.close();
      return;
    }
    this.audioCall = call;
    const clear = () => {
      if (this.audioCall === call) this.audioCall = null;
    };
    call.on("close", clear);
    call.on("error", clear);
    this.incomingAudioHandler({
      answer: (stream) => {
        if (!this.closed && this.audioCall === call) call.answer(stream);
      },
      close: () => {
        call.close();
        clear();
      },
      onStream: (listener) => call.on("stream", listener),
      onClose: (handler) => {
        call.on("close", handler);
        call.on("error", handler);
      },
    });
  }

  startAudioCall(stream: MediaStream, onRemoteStream: (stream: MediaStream) => void, onClose?: () => void): void {
    if (!this.peer || !this.remotePeerId || this.audioCall) throw new Error("Voice calling is not available on this connection.");
    const call = this.peer.call(this.remotePeerId, stream);
    this.audioCall = call;
    const clear = () => {
      if (this.audioCall === call) this.audioCall = null;
      onClose?.();
    };
    call.on("stream", onRemoteStream);
    call.on("close", clear);
    call.on("error", clear);
  }

  endAudioCall(): void { this.audioCall?.close(); this.audioCall = null; }

  send(message: LinkMessage): boolean {
    if (this.closed || !this.connection.open) return false;
    try {
      this.connection.send(message);
      return true;
    } catch {
      this.notifyClosed();
      return false;
    }
  }

  onMessage(handler: (message: LinkMessage) => void): () => void {
    this.messageHandler = handler;
    queueMicrotask(() => this.flush());
    return () => {
      if (this.messageHandler === handler) this.messageHandler = null;
    };
  }

  waitForMessage<T extends LinkMessage["t"]>(type: T, timeoutMs = 20000): Promise<Extract<LinkMessage, { t: T }>> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let unsubscribe: () => void = () => {};
      let unsubscribeClose: () => void = () => {};
      const timer = window.setTimeout(() => finish(new Error("The other player did not respond in time.")), timeoutMs);
      const cleanup = () => {
        window.clearTimeout(timer);
        unsubscribe();
        unsubscribeClose();
      };
      const finish = (error?: Error, message?: LinkMessage) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error);
        else resolve(message as Extract<LinkMessage, { t: T }>);
      };
      unsubscribe = this.onMessage((message) => {
        if (message.t === type) finish(undefined, message);
      });
      unsubscribeClose = this.onClose(() => finish(new Error("The other player closed the connection.")));
    });
  }

  onClose(handler: () => void): () => void {
    this.closeHandlers.add(handler);
    if (this.closed) handler();
    return () => { this.closeHandlers.delete(handler); };
  }

  close(): void {
    if (this.closed) return;
    try { this.connection.close(); } catch { /* already closed */ }
    this.notifyClosed();
  }

  private flush(): void {
    while (this.messageHandler && this.queue.length > 0) {
      const message = this.queue.shift();
      if (message) this.messageHandler(message);
    }
  }

  private notifyClosed(): void {
    if (this.closed) return;
    this.closed = true;
    this.endAudioCall();
    this.onClosed?.();
    for (const handler of [...this.closeHandlers]) handler();
    this.closeHandlers.clear();
  }
}
