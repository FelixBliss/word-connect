import { packCode, unpackCode } from "./code";
import { parseLinkPayload, type LinkMessage } from "./protocol";

/**
 * Direct connection between two browsers for Friend Link. There is no game server: the two
 * players exchange one code each (host offer, then guest reply) and the phones connect directly.
 * The public STUN address only helps each phone discover their network address.
 */

const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
const OPEN_TIMEOUT_MS = 20000;
const PING_INTERVAL_MS = 3000;
const SILENCE_LIMIT_MS = 10000;

type SdpPayload = { k: "offer" | "reply"; sdp: string };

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
      // ICE can briefly report `disconnected` while a mobile network changes. Let the
      // data-channel heartbeat decide whether that interruption becomes a real loss.
      if (pc.connectionState === "failed" || pc.connectionState === "closed") this.notifyClosed();
    };
  }

  static async host(): Promise<{ link: FriendLink; code: string }> {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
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
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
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
    const channel = this.channel;
    if (channel?.readyState !== "open") return false;
    try {
      channel.send(JSON.stringify(message));
      return true;
    } catch {
      // A mobile radio transition can close the channel between the readyState
      // check and send(). Report the same failure path as an unavailable channel.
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
      const message = parseLinkPayload(event.data);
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