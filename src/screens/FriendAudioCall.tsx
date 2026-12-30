import { useEffect, useRef, useState } from "react";
import type { FriendLink } from "../features/friend/link/friendLink";
import "./friend-audio.css";

type CallStatus = "idle" | "calling" | "incoming" | "connected" | "error";

export function FriendAudioCall({ link }: { link: FriendLink }) {
  const [status, setStatus] = useState<CallStatus>("idle");
  const [pendingAction, setPendingAction] = useState<"start" | "accept" | null>(null);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");
  const [audioNeedsGesture, setAudioNeedsGesture] = useState(false);
  const local = useRef<MediaStream | null>(null);
  const disposed = useRef(false);
  const remote = useRef<HTMLAudioElement>(null);
  const incoming = useRef<{
    answer: (stream: MediaStream) => void;
    close: () => void;
    onStream: (handler: (stream: MediaStream) => void) => void;
    onClose: (handler: () => void) => void;
  } | null>(null);

  const stopLocalTracks = () => {
    local.current?.getTracks().forEach((track) => track.stop());
    local.current = null;
  };

  const clearRemoteAudio = () => {
    if (!remote.current) return;
    remote.current.pause();
    remote.current.srcObject = null;
    setAudioNeedsGesture(false);
  };

  const clearCallMedia = () => {
    stopLocalTracks();
    clearRemoteAudio();
    setMuted(false);
  };

  const attachRemoteStream = (stream: MediaStream) => {
    if (remote.current) {
      remote.current.srcObject = stream;
      void remote.current.play().then(() => {
        setAudioNeedsGesture(false);
        setError("");
      }).catch(() => {
        // Android WebView may require a second, explicit user gesture for remote audio.
        setAudioNeedsGesture(true);
      });
    }
    setStatus("connected");
  };

  const enableRemoteAudio = async () => {
    try {
      await remote.current?.play();
      setAudioNeedsGesture(false);
      setError("");
    } catch {
      setError("Audio is still blocked. Check your device volume and try again.");
    }
  };

  const microphoneStream = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Voice calling requires a secure connection and microphone support.");
    }
    if (!local.current) {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      // Permission may resolve after the call screen has already unmounted.
      if (disposed.current) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error("The voice call was closed before microphone access completed.");
      }
      local.current = stream;
    }
    return local.current;
  };

  useEffect(() => {
    disposed.current = false;
    const removeIncoming = link.onIncomingAudioCall((call) => {
      incoming.current = call;
      call.onClose(() => {
        if (incoming.current === call) incoming.current = null;
        clearCallMedia();
        setPendingAction(null);
        setError("");
        setStatus("idle");
      });
      setStatus("incoming");
    });
    const removeClose = link.onClose(() => {
      incoming.current = null;
      clearCallMedia();
      setStatus("idle");
    });
    return () => {
      disposed.current = true;
      removeIncoming();
      removeClose();
      incoming.current?.close();
      incoming.current = null;
      link.endAudioCall();
      clearCallMedia();
    };
  }, [link]);

  const continueWithMicrophone = async () => {
    const action = pendingAction;
    if (!action) return;
    setPendingAction(null);
    setError("");
    try {
      const stream = await microphoneStream();
      if (action === "start") {
        setStatus("calling");
        link.startAudioCall(stream, attachRemoteStream, () => {
          clearCallMedia();
          setError("Voice call ended.");
          setStatus("idle");
        });
        return;
      }
      const call = incoming.current;
      if (!call) {
        stopLocalTracks();
        setStatus("idle");
        return;
      }
      // Subscribe before answering so an early remote stream cannot be missed.
      setStatus("calling");
      call.onStream(attachRemoteStream);
      call.answer(stream);
    } catch (failure) {
      stopLocalTracks();
      setStatus("error");
      setError(failure instanceof Error ? failure.message : "Could not start voice call.");
    }
  };

  const end = () => {
    link.endAudioCall();
    incoming.current?.close();
    incoming.current = null;
    clearCallMedia();
    setError("");
    setStatus("idle");
  };

  const toggleMute = () => {
    const next = !muted;
    local.current?.getAudioTracks().forEach((track) => { track.enabled = !next; });
    setMuted(next);
  };

  return (
    <aside className="friend-audio-call" aria-label="Friend voice call">
      <audio ref={remote} autoPlay playsInline />
      {pendingAction && (
        <div className="friend-audio-disclosure" role="dialog" aria-modal="true" aria-label="Microphone use disclosure">
          <p>Voice calls use your microphone to send live audio to the friend you are connected to. Word Connect does not record or store call audio. Your microphone is accessed only for this call.</p>
          <button type="button" onClick={() => void continueWithMicrophone()}>CONTINUE</button>
          <button type="button" onClick={() => setPendingAction(null)}>CANCEL</button>
        </div>
      )}
      {(status === "idle" || status === "error") && (
        <button type="button" onClick={() => { setError(""); setPendingAction("start"); }}>☎ VOICE CALL</button>
      )}
      {status === "incoming" && (
        <>
          <span>Incoming voice call</span>
          <button type="button" onClick={() => { setError(""); setPendingAction("accept"); }}>ACCEPT</button>
          <button type="button" onClick={end}>DECLINE</button>
        </>
      )}
      {status === "calling" && (
        <>
          <span>Connecting voice…</span>
          <button type="button" onClick={end}>CANCEL</button>
        </>
      )}
      {status === "connected" && (
        <>
          <span>● Voice connected</span>
          {audioNeedsGesture && <button type="button" onClick={() => void enableRemoteAudio()}>ENABLE AUDIO</button>}
          <button type="button" onClick={toggleMute}>{muted ? "UNMUTE" : "MUTE"}</button>
          <button type="button" onClick={end}>END CALL</button>
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </aside>
  );
}
