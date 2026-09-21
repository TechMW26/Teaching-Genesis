"use client";
import {materializeBoard} from "@/lib/blackboard/materialize";
import {EXPLAIN_BOARD} from "@/lib/blackboard/tool-result";
import {shouldDisplayQuestion} from "@/lib/blackboard/question-intent";
import { useCallback, useRef, useState } from "react";
import {
  assertBoardRequest,
  type BoardCommand,
  type BoardPage,
} from "@/lib/blackboard/protocol";
export function useTeachingBoard() {
  const [open, setOpen] = useState(false),
    [page, setPage] = useState<BoardPage | null>(null),
    [busy, setBusy] = useState(false);
  const signature=useRef("");
  const generation = useRef(0),
    controller = useRef<AbortController | null>(null);
  const close = useCallback(() => {
    signature.current="";
    generation.current++;
    controller.current?.abort();
    setOpen(false);
    setPage(null);
    setBusy(false);
  }, []);
  const run = useCallback(async (command: BoardCommand) => {
    command=materializeBoard(command);
    assertBoardRequest(command);
    if(command.mode === "question" && command.question && !shouldDisplayQuestion(command.question)) return "Basic conversational question: intentionally not displayed. Ask it aloud in the active conversation language. Do not open the board for onboarding, preferences or readiness.";
    if(command.question&&!shouldDisplayQuestion(command.question))command={...command,question:undefined};
    const nextSignature=JSON.stringify(command);
    if(nextSignature===signature.current)return EXPLAIN_BOARD;
    signature.current=nextSignature;
    const gen = ++generation.current;
    controller.current?.abort();
    setBusy(false);
    if (command.mode === "clear") {
      signature.current="";
      setPage(null);
      setOpen(false);
      return "Blackboard cleared.";
    }
    setOpen(true);
    setPage(command);
    if (command.mode === "image" || command.mode === "video") {
      if (!command.query.trim()) {
        signature.current="";
        setPage({ ...command, error: "A search topic is required" });
        throw Error("A search topic is required");
      }
      const abort = new AbortController();
      controller.current = abort;
      setBusy(true);
      const timeout=setTimeout(()=>abort.abort(),8000);
      try {
        const r = await fetch("/api/blackboard/media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: command.query, kind: command.mode }),
          signal: abort.signal,
        });
        const data = await r.json();
        if (!r.ok) throw Error(data.error || "Media search failed");
        if (gen !== generation.current)
          return "Superseded by a newer board update.";
        if (!data.items?.length)
          throw Error(
            "No matching playable media found. Try a more specific topic or ask for a drawn diagram.",
          );
        setPage({ ...command, media: data.items });
        return (
          "Displayed media candidates: " +
          data.items.map((m: { title: string }) => m.title).join("; ") +
          (command.mode === "video" ? ". Video is ready for user-initiated playback. Explain what it covers; pause only during actual playback." : ". " + EXPLAIN_BOARD)
        );
      } catch (e) {
        if(gen!==generation.current)return "Superseded by a newer board update.";
        if(gen===generation.current)signature.current="";
        if (gen === generation.current)
          setPage({
            ...command,
            error: e instanceof Error ? e.message : "Media unavailable",
          });
        throw e;
      } finally {
        clearTimeout(timeout);
        if (gen === generation.current) setBusy(false);
      }
    }
    if (command.mode === "question" && command.question) return "Question displayed: " + command.question.prompt + ". Keep the active spoken language; English tool text is not a learner language change. Read this question aloud, then wait for the learner answer. Do not reveal the answer or replace the question yet.";
    return EXPLAIN_BOARD;
  }, []);
  return { open, page, busy, run, close, show: () => setOpen(true) };
}
