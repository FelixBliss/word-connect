import { useEffect, useRef, useState } from "react";
import type { FriendLink } from "../features/friend/link/friendLink";
import "./friend-audio.css";
export function FriendAudioCall({ link }: { link: FriendLink }) {
 const [status,setStatus]=useState<"idle"|"calling"|"incoming"|"connected"|"error">("idle"); const [pendingAction,setPendingAction]=useState<"start"|"accept"|null>(null);
 const [muted,setMuted]=useState(false); const [error,setError]=useState("");
 const local=useRef<MediaStream|null>(null); const remote=useRef<HTMLAudioElement>(null);
 const incoming=useRef<{answer:(s:MediaStream)=>void;close:()=>void;onStream:(h:(s:MediaStream)=>void)=>void}|null>(null);
 const attach=(s:MediaStream)=>{if(remote.current){remote.current.srcObject=s;void remote.current.play().catch(()=>setError("Tap to enable call audio."));}setStatus("connected");};
 const mic=async()=>{if(!navigator.mediaDevices?.getUserMedia)throw new Error("Voice calling requires a secure connection and microphone support.");if(!local.current)local.current=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});return local.current;};
 useEffect(()=>{const a=link.onIncomingAudioCall(c=>{incoming.current=c;setStatus("incoming");});const b=link.onClose(()=>{local.current?.getTracks().forEach(t=>t.stop());local.current=null;setStatus("idle");});return()=>{a();b();incoming.current?.close();link.endAudioCall();local.current?.getTracks().forEach(t=>t.stop());local.current=null;};},[link]);
 const start=()=>{setError("");setPendingAction("start");};
 const accept=()=>{setError("");setPendingAction("accept");};
 const continueWithMicrophone=async()=>{const action=pendingAction;if(!action)return;setPendingAction(null);try{const stream=await mic();if(action==="start"){setStatus("calling");link.startAudioCall(stream,attach);return;}if(!incoming.current){stream.getTracks().forEach(t=>t.stop());return;}incoming.current.answer(stream);incoming.current.onStream(attach);setStatus("calling");}catch(e){setStatus("error");setError(e instanceof Error?e.message:"Could not start voice call.");}};
 const end=()=>{link.endAudioCall();incoming.current?.close();incoming.current=null;local.current?.getTracks().forEach(t=>t.stop());local.current=null;setMuted(false);setStatus("idle");};
 const mute=()=>{const n=!muted;local.current?.getAudioTracks().forEach(t=>t.enabled=!n);setMuted(n);};
 return <aside className="friend-audio-call" aria-label="Friend voice call"><audio ref={remote} autoPlay playsInline/>
 {pendingAction?<div className="friend-audio-disclosure" role="dialog" aria-modal="true" aria-label="Microphone use disclosure"><p>Voice calls use your microphone to send live audio to the friend you are connected to. Word Connect does not record or store call audio. Your microphone is accessed only for this call.</p><button onClick={()=>void continueWithMicrophone()}>CONTINUE</button><button onClick={()=>setPendingAction(null)}>CANCEL</button></div>:null}
 {status==="idle"||status==="error"?<button onClick={start}>☎ VOICE CALL</button>:null}
 {status==="incoming"?<><span>Incoming voice call</span><button onClick={accept}>ACCEPT</button><button onClick={end}>DECLINE</button></>:null}
 {status==="calling"?<><span>Connecting voice…</span><button onClick={end}>CANCEL</button></>:null}
 {status==="connected"?<><span>● Voice connected</span><button onClick={mute}>{muted?"UNMUTE":"MUTE"}</button><button onClick={end}>END CALL</button></>:null}
 {error?<small role="alert">{error}</small>:null}</aside>;
}