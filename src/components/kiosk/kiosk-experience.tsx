"use client";

/* Portraits are user uploads served by Vercel Blob. */
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import dynamic from "next/dynamic";
import {createSpokenQuestionMirror} from "@/lib/blackboard/spoken-question";
import {useTeachingBoard} from "@/hooks/use-teaching-board";
import {boardToolResult} from "@/lib/blackboard/tool-result";
import {BoardCommandError,parseBoardEvent} from "@/lib/blackboard/protocol";
const TeachingBoard=dynamic(()=>import("./teaching-board").then(m=>m.TeachingBoard),{ssr:false});
import DailyIframe, { type DailyCall } from "@daily-co/daily-js";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { ChromaKeyVideo } from "@/components/kiosk/chroma-key-video";
import { KioskCalibrationPanel } from "@/components/kiosk/kiosk-calibration-panel";
import { KioskLoadingOrb } from "@/components/kiosk/kiosk-loading-orb";
import { getAvatarCutoutUrl } from "@/lib/avatar-cutouts";
import { resolveFaceFilter } from "@/lib/face-filters";
import { useFrontDisplayBridge } from "@/hooks/use-kiosk-display-bridge";
import { calibrationStyle } from "@/lib/kiosk-calibration";
import type { PublicKioskAgent } from "@/lib/types";

export function KioskExperience({
  kiosk,
  canConfigure = false,
  previewRole,
}: {
  kiosk: PublicKioskAgent;
  canConfigure?: boolean;
  previewRole?: "student" | "teacher" | "parent";
}) {
  return (
    <ConversationProvider>
      <KioskSession kiosk={kiosk} canConfigure={canConfigure} previewRole={previewRole} />
    </ConversationProvider>
  );
}

function waitForLiveMicrophone(call: DailyCall, timeoutMs = 5_000) {
  return new Promise<void>((resolve, reject) => {
    const inspect = () => {
      const track = call.participants().local?.tracks.audio.persistentTrack;
      if (!call.localAudio() || !track || track.readyState !== "live") return;
      cleanup();
      resolve();
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(
        new Error(
          "Microphone access is required for the Guruji agent to hear you.",
        ),
      );
    }, timeoutMs);
    const cleanup = () => {
      window.clearTimeout(timer);
      call.off("participant-updated", inspect);
      call.off("track-started", inspect);
    };
    call.on("participant-updated", inspect);
    call.on("track-started", inspect);
    inspect();
  });
}

function KioskSession({
  kiosk,
  canConfigure,
  previewRole,
}: {
  kiosk: PublicKioskAgent;
  canConfigure: boolean;
  previewRole?: "student" | "teacher" | "parent";
}) {
  const sessionEndpoint = previewRole ? "/api/preview/session" : `/api/public/kiosks/${kiosk.slug}/tavus-session`;
  const agentVideoRef = useRef<HTMLVideoElement>(null);
  const agentAudioRef = useRef<HTMLAudioElement>(null);
  const dailyRef = useRef<DailyCall | null>(null);
  const tavusConversationId = useRef("");
  const startingRef = useRef(false);
  const endingRef = useRef(false);
  const retryTimerRef = useRef(0);
  const visualTrackTimerRef = useRef(0);
  const audioResumeAbortRef = useRef<AbortController | null>(null);
  const board=useTeachingBoard();
  const {run:runBoard,close:closeBoard}=board;
  const mediaWasMic=useRef(false);
  const mediaPlaying=useRef(false);
  const onMediaPlaying=useCallback((playing:boolean)=>{
    const current=dailyRef.current;
    const call=current && !current.isDestroyed()?current:null;
    if(playing&&!mediaPlaying.current){mediaWasMic.current=!!call?.localAudio();call?.setLocalAudio(false);if(tavusConversationId.current)call?.sendAppMessage({message_type:"conversation",event_type:"conversation.interrupt",conversation_id:tavusConversationId.current},"*");}
    if(!playing&&mediaPlaying.current&&mediaWasMic.current)call?.setLocalAudio(true);
    mediaPlaying.current=playing;if(agentAudioRef.current)agentAudioRef.current.muted=playing;
  },[]);
  const [starting, setStarting] = useState(false);
  const [visualConnected, setVisualConnected] = useState(false);
  const [tavusJoined, setTavusJoined] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [microphoneReady, setMicrophoneReady] = useState(false);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [calibration, setCalibration] = useState(kiosk.calibration);
  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const {publishVisualSession}=useFrontDisplayBridge(kiosk.slug,false);
  const visualReady =
    kiosk.visual.status === "ready" &&
    Boolean(kiosk.visual.faceId && kiosk.visual.palId);
  const tavusFullPipeline = kiosk.visual.pipelineMode === "full";
  const scenicCutout = getAvatarCutoutUrl(kiosk.slug);
  const cutoutUrl = scenicCutout || (kiosk.slug === "ananya" ? kiosk.visual.imageUrl : undefined);
  const faceFilter = resolveFaceFilter(kiosk.slug, calibration.faceFilter);
  const echoToVisual = useCallback(
    (message: string) => {
      if (
        tavusFullPipeline ||
        !dailyRef.current ||
        !tavusConversationId.current
      )
        return;
      dailyRef.current.sendAppMessage(
        {
          message_type: "conversation",
          event_type: "conversation.echo",
          conversation_id: tavusConversationId.current,
          properties: {
            modality: "text",
            text: message,
            audio: null,
            sample_rate: 24_000,
            inference_id: crypto.randomUUID(),
            done: true,
          },
        },
        "*",
      );
    },
    [tavusFullPipeline],
  );

  const conversation = useConversation({
    onMessage: ({ role, message }) => {
      if (!tavusFullPipeline && role === "agent") echoToVisual(message);
    },
    onError: (message) => setSessionError(message),
  });
  const connected = tavusFullPipeline
    ? tavusJoined
    : conversation.status === "connected";
  const connecting =
    starting || (!tavusFullPipeline && conversation.status === "connecting");

  const handleVisualAvailability = useCallback((available: boolean) => {
    setVisualConnected(available);
    if (!available) return;
    window.clearTimeout(visualTrackTimerRef.current);
    setSessionError((current) =>
      current.startsWith("Guruji live video") ? "" : current,
    );
  }, []);

  const stopTavusSession = useCallback(
    async (keepalive = false) => {
      closeBoard();onMediaPlaying(false);
      const conversationId = tavusConversationId.current;
      tavusConversationId.current = "";
      if (!conversationId) return;
      await fetch(sessionEndpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId }),
        keepalive,
      }).catch(() => undefined);
    },
    [sessionEndpoint,closeBoard,onMediaPlaying],
  );

  useEffect(
    () => () => {
      window.clearTimeout(retryTimerRef.current);
      window.clearTimeout(visualTrackTimerRef.current);
      audioResumeAbortRef.current?.abort();
      publishVisualSession(null);
      void stopTavusSession(true);
      void dailyRef.current?.destroy();
    },
    [publishVisualSession, stopTavusSession],
  );

  useEffect(() => {
    const handlePageHide = () => void stopTavusSession(true);
    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [stopTavusSession]);

  const connectVisual = useCallback(async () => {
    if (!visualReady) return false;
    await dailyRef.current?.destroy();
    await stopTavusSession();
    dailyRef.current = null;
    window.clearTimeout(visualTrackTimerRef.current);
    audioResumeAbortRef.current?.abort();
    audioResumeAbortRef.current = null;
    if (agentAudioRef.current) {
      agentAudioRef.current.pause();
      agentAudioRef.current.srcObject = null;
    }
    setVisualConnected(false);
    setTavusJoined(false);
    setAudioBlocked(false);
    setMicrophoneReady(false);
    setAgentSpeaking(false);

    const response = await fetch(
      sessionEndpoint,
      { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(previewRole ? {role:previewRole} : {}) },
    );
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      setSessionError(body.error || "Teacher session could not start");
      return false;
    }
    const session = (await response.json()) as {
      conversation_url: string;
      meeting_token?: string;
      conversation_id: string;
    };
    tavusConversationId.current = session.conversation_id;
    publishVisualSession({
      conversationUrl: session.conversation_url,
      meetingToken: session.meeting_token,
      conversationId: session.conversation_id,
    });
    const call = DailyIframe.createCallObject({
      audioSource: tavusFullPipeline,
      videoSource: false,
      startAudioOff: !tavusFullPipeline,
    });
    dailyRef.current = call;
    const mirrorQuestion=createSpokenQuestionMirror(session.conversation_id);
    const handled=new Set<string>();
    let boardQueue=Promise.resolve();
    call.on("app-message",event=>{
      const sender=call.participants()[event.fromId];
      if(dailyRef.current!==call || !sender || sender.local || !sender.owner)return;
      const spokenQuestion=mirrorQuestion(event.data);
      if(spokenQuestion)boardQueue=boardQueue.then(async()=>{if(dailyRef.current===call)await runBoard(spokenQuestion)}).catch(()=>{});
      let parsed;
      try {parsed=parseBoardEvent(event.data,session.conversation_id)}catch(error){
        if(error instanceof BoardCommandError && error.needsResult)call.sendAppMessage(boardToolResult(session.conversation_id,error.toolCallId,error.message,"error"),"*");
        return;
      }
      if(!parsed || handled.has(parsed.id))return;
      if(handled.size>100)handled.clear();handled.add(parsed.id);
      const {id,command,speech,needsResult}=parsed;
      if(!needsResult){
        // One-way visual updates never gate speech or wait behind media retrieval.
        onMediaPlaying(false);
        void runBoard(command).catch(()=>{if(dailyRef.current===call)setSessionError("This visual could not be displayed. The lesson can continue.")});
        return;
      }
      boardQueue=boardQueue.then(async()=>{
        if(dailyRef.current!==call)return;
        let output:string,status:"success"|"error"="success";
        try{onMediaPlaying(false);output=await runBoard(command);if(speech)output=speech}catch(e){status="error";output=e instanceof Error?e.message:"Board update failed"}
        if(dailyRef.current===call)call.sendAppMessage(boardToolResult(session.conversation_id,id,output,status),"*");
      }).catch(()=>{if(dailyRef.current===call)setSessionError("Could not acknowledge the board update. Please retry the lesson step.")});
    });
    const attachRemote = () => {
      const remote = Object.values(call.participants()).find(
        (participant) =>
          !participant.local && participant.tracks.video.persistentTrack,
      );
      const video = remote?.tracks.video.persistentTrack;
      const audio = tavusFullPipeline
        ? remote?.tracks.audio.persistentTrack
        : undefined;
      if (!agentVideoRef.current || !video) return;
      const element = agentVideoRef.current;
      element.muted = true;
      const currentVideo =
        element.srcObject instanceof MediaStream
          ? element.srcObject.getVideoTracks()[0]
          : undefined;
      if (currentVideo?.id !== video.id) {
        setVisualConnected(false);
        element.srcObject = new MediaStream([video]);
      }
      void element.play().catch(() => {
        setVisualConnected(false);
        setSessionError(
          "Teacher session could not start. Please start a new conversation.",
        );
      });

      const audioElement = agentAudioRef.current;
      if (!audioElement || !audio) return;
      const currentAudio =
        audioElement.srcObject instanceof MediaStream
          ? audioElement.srcObject.getAudioTracks()[0]
          : undefined;
      if (currentAudio?.id !== audio.id)
        audioElement.srcObject = new MediaStream([audio]);
      void audioElement
        .play()
        .then(() => {
          audioResumeAbortRef.current?.abort();
          audioResumeAbortRef.current = null;
          setAudioBlocked(false);
        })
        .catch(() => {
          setAudioBlocked(true);
          audioResumeAbortRef.current?.abort();
          const controller = new AbortController();
          audioResumeAbortRef.current = controller;
          window.addEventListener(
            "pointerdown",
            () => {
              void audioElement
                .play()
                .then(() => {
                  setAudioBlocked(false);
                  controller.abort();
                })
                .catch(() => undefined);
            },
            { once: true, signal: controller.signal },
          );
        });
    };
    call.on("participant-updated", attachRemote);
    call.on("participant-joined", attachRemote);
    call.on("track-started", attachRemote);
    call.on("participant-left", attachRemote);
    call.on("active-speaker-change", (event) => {
      const participant = call.participants()[event.activeSpeaker.peerId];
      setAgentSpeaking(Boolean(participant && !participant.local));
    });
    call.on("error", (event) => {
      setVisualConnected(false);
      setTavusJoined(false);
      setMicrophoneReady(false);
      setAgentSpeaking(false);
      setSessionError(event.errorMsg || "Guruji live video disconnected");
    });
    visualTrackTimerRef.current = window.setTimeout(() => {
      setSessionError(
        "Guruji live video did not join the session. Please start a new conversation.",
      );
    }, 20_000);
    try {
      if (tavusFullPipeline) {
        await call.startCamera({
          audioSource: true,
          videoSource: false,
          startAudioOff: false,
        });
      }
      await call.join({
        url: session.conversation_url,
        token: session.meeting_token,
      });
      if (tavusFullPipeline) {
        call.setLocalAudio(true);
        await waitForLiveMicrophone(call);
        setMicrophoneReady(true);
      }
      setTavusJoined(true);
      attachRemote();
      return true;
    } catch (reason) {
      window.clearTimeout(visualTrackTimerRef.current);
      setTavusJoined(false);
      setMicrophoneReady(false);
      setAgentSpeaking(false);
      setSessionError(
        reason instanceof Error
          ? reason.message
          : "Guruji could not join the live video session. Please start a new conversation.",
      );
      await call.destroy().catch(() => undefined);
      if (dailyRef.current === call) dailyRef.current = null;
      await stopTavusSession();
      return false;
    }
  }, [
    sessionEndpoint,
    runBoard,
    onMediaPlaying,
    previewRole,
    publishVisualSession,
    stopTavusSession,
    tavusFullPipeline,
    visualReady,
  ]);

  const start = useCallback(async () => {
    if (
      startingRef.current ||
      conversation.status === "connected" ||
      conversation.status === "connecting"
    )
      return;
    startingRef.current = true;
    setStarting(true);
    setSessionError("");
    try {
      if (tavusFullPipeline) {
        const hasVisual = await connectVisual();
        if (!hasVisual) {
          window.clearTimeout(retryTimerRef.current);
        }
        return;
      }
      const visualTask = connectVisual().catch(() => false);
      const tokenTask = fetch(
        `/api/public/kiosks/${kiosk.slug}/conversation-token`,
        { method: "POST" },
      );
      const [hasVisual, response] = await Promise.all([visualTask, tokenTask]);
      const body = (await response.json()) as {
        token?: string;
        error?: string;
      };
      if (!response.ok || !body.token)
        throw new Error(body.error || "Could not start the voice session");
      await conversation.startSession({
        conversationToken: body.token,
        connectionType: "webrtc",
      });
      if (!hasVisual) setVisualConnected(false);
    } catch (reason) {
      setSessionError(
        reason instanceof Error
          ? reason.message
          : "Could not start the conversation",
      );
      publishVisualSession(null);
      await dailyRef.current?.destroy();
      await stopTavusSession();
      dailyRef.current = null;
      window.clearTimeout(visualTrackTimerRef.current);
      setVisualConnected(false);
      setTavusJoined(false);
      window.clearTimeout(retryTimerRef.current);
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }, [
    connectVisual,
    conversation,
    kiosk.slug,
    publishVisualSession,
    stopTavusSession,
    tavusFullPipeline,
  ]);

  const end = useCallback(async () => {
    if (endingRef.current) return;
    endingRef.current = true;
    try {
      if (!tavusFullPipeline) conversation.endSession();
      publishVisualSession(null);
      await Promise.all([dailyRef.current?.destroy(), stopTavusSession()]);
      dailyRef.current = null;
      window.clearTimeout(visualTrackTimerRef.current);
      audioResumeAbortRef.current?.abort();
      audioResumeAbortRef.current = null;
      if (agentAudioRef.current) {
        agentAudioRef.current.pause();
        agentAudioRef.current.srcObject = null;
      }
      setVisualConnected(false);
      setTavusJoined(false);
      setAudioBlocked(false);
      setMicrophoneReady(false);
      setAgentSpeaking(false);
    } finally {
      endingRef.current = false;
    }
  }, [conversation, publishVisualSession, stopTavusSession, tavusFullPipeline]);

  return (
    <main
      className={`avatar-kiosk-stage teacher-stage ${previewRole ? "public-preview-stage" : ""} ${board.open ? "has-blackboard" : ""}`}
      data-conversation-status={
        tavusFullPipeline
          ? tavusJoined
            ? "connected"
            : "disconnected"
          : conversation.status
      }
      data-microphone-ready={microphoneReady}
      data-session-error={sessionError || undefined}
    >
      <header className="teacher-kiosk-header">
        <Link href={previewRole ? "/preview" : "/dashboard/teachers"}>{previewRole ? "← Change role" : "← Back to teachers"}</Link>
        <span>{kiosk.name} · AI teacher</span>
        <Link href={previewRole ? "/login" : "/dashboard/settings"}>{previewRole ? "School sign in" : "My account"}</Link>
      </header>
      <div className="teacher-kiosk-controls">
        <p>{kiosk.appearance.welcomeTitle}</p>
        <small>
          {previewRole ? `Public preview · ${previewRole} · 5 minute session` : "Private conversation · Your learning context is remembered"}
        </small>
        <div>
          {!connected ? (
            <button
              disabled={connecting || starting || !visualReady}
              onClick={() => void start()}
            >
              {!visualReady
                ? "Avatar training"
                : connecting || starting
                  ? "Connecting…"
                  : "Start learning"}
            </button>
          ) : (
            <button
              onClick={() => {
                void end();
              }}
            >
              End conversation
            </button>
          )}
          <button onClick={board.show}>Annotate</button>
        </div>
      </div>
      {board.open && <TeachingBoard canAnswer={connected && tavusFullPipeline} onAnswer={(question,answer)=>{
        const call=dailyRef.current,id=tavusConversationId.current;
        if(!connected||!call||call.isDestroyed()||!id||board.page?.question?.id!==question.id)throw Error('This question is no longer active.');
        call.sendAppMessage({message_type:'conversation',event_type:'conversation.interrupt',conversation_id:id},'*');
        call.sendAppMessage({message_type:'conversation',event_type:'conversation.respond',conversation_id:id,properties:{text:JSON.stringify({kind:'learner_answer',questionId:question.id,question:question.prompt,answer:answer.slice(0,500)})}},'*');
      }} page={board.page} busy={board.busy} onClose={()=>{onMediaPlaying(false);closeBoard()}} onMediaPlaying={onMediaPlaying}/>}
      <div className="avatar-kiosk-vignette" aria-hidden="true" />

      {scenicCutout && (
        <>
          <div className="avatar-kiosk-ground" aria-hidden="true" />
          <div className="avatar-kiosk-grass is-back" aria-hidden="true" />
        </>
      )}

      <div
        className={`avatar-kiosk-agent-layer ${cutoutUrl ? "has-full-body" : ""}`}
        data-avatar-slug={kiosk.slug}
        style={calibrationStyle(calibration)}
      >
        <div
          className={`avatar-kiosk-avatar-rig ${visualConnected ? "is-live" : ""} ${connected ? (agentSpeaking ? "is-speaking" : "is-listening") : "is-idle"}`}
        >
          {cutoutUrl && (
            <div className="avatar-kiosk-body-stack" aria-hidden="true">
              <img
                className="avatar-kiosk-full-body is-base"
                src={cutoutUrl}
                alt=""
              />
              <div className="avatar-kiosk-body-morph-window">
                <img
                  className="avatar-kiosk-full-body is-morph"
                  src={cutoutUrl}
                  alt=""
                />
              </div>
            </div>
          )}
          <KioskLoadingOrb
            preset={calibration.loadingOrb}
            visible={
              ((connecting || starting) && !visualConnected) || calibrationOpen
            }
            reactive={agentSpeaking}
          />
          <ChromaKeyVideo
            ref={agentVideoRef}
            muted
            faceFilter={faceFilter}
            calibration={calibration}
            onAvailabilityChange={handleVisualAvailability}
            className={`${visualConnected ? "is-visible" : ""} ${cutoutUrl ? "is-rig-bound" : ""}`}
          />
        </div>
        <audio ref={agentAudioRef} autoPlay aria-hidden="true" />
        {!cutoutUrl && !visualConnected && kiosk.visual.imageUrl && (
          <img
            className="avatar-kiosk-portrait"
            src={kiosk.visual.imageUrl}
            alt=""
          />
        )}
      </div>
      {scenicCutout && (
        <div className="avatar-kiosk-grass is-front" aria-hidden="true" />
      )}
      {(canConfigure || !!previewRole) && (
        <KioskCalibrationPanel
          kioskId={kiosk.id}
          canSaveGlobally={canConfigure}
          initialCalibration={kiosk.calibration}
          activeFilter={faceFilter}
          onPreview={setCalibration}
          onOpenChange={setCalibrationOpen}
        />
      )}

      {(sessionError || audioBlocked) && (
        <div className="avatar-kiosk-camera-error">
          {sessionError ||
            (audioBlocked
              ? "Tap the screen once to enable live sound."
              : "")}
        </div>
      )}
    </main>
  );
}
