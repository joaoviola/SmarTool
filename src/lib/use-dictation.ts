import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Dictation through the browser's own speech recognition. Nothing is uploaded by us: the
 * browser does the listening and hands back text, so there is no audio to store and no key
 * to spend. Chrome and Edge support it; everywhere else `supported` is false and the caller
 * simply does not offer the button.
 *
 * Two behaviours of the underlying API have to be worked around, and both were causing the
 * dictation to look broken:
 *   - Chrome ends the session on its own after a pause, even with `continuous`. Unless it is
 *     restarted the microphone goes quiet mid-sentence, which reads as "it stopped working".
 *   - Waiting only for settled phrases means nothing appears on screen for seconds at a time.
 *     Interim text is surfaced separately so the speaker sees the words as they are spoken,
 *     while only the settled version is committed.
 */

type SpeechResult = { 0: { transcript: string }; isFinal: boolean; length: number };

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type RecognitionConstructor = new () => Recognition;

function recognitionClass(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/** Errors worth giving up on; everything else is a pause the recogniser can recover from. */
const FATAL = new Set(["not-allowed", "service-not-allowed", "audio-capture"]);

export function useDictation(language: string, onTranscript: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [denied, setDenied] = useState(false);

  const recognition = useRef<Recognition | null>(null);
  // Separate from `listening`: the recogniser restarts many times inside one dictation.
  const wanted = useRef(false);
  // Held in a ref so a restart never captures a stale callback or language.
  const handler = useRef(onTranscript);
  handler.current = onTranscript;
  const lang = useRef(language);
  lang.current = language;

  const launch = useCallback(() => {
    const Recogniser = recognitionClass();
    if (!Recogniser || recognition.current) return;

    const instance = new Recogniser();
    instance.lang = lang.current;
    instance.continuous = true;
    instance.interimResults = true;
    instance.maxAlternatives = 1;

    instance.onresult = (event) => {
      let settled = "";
      let pending = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result) continue;
        if (result.isFinal) settled += result[0].transcript;
        else pending += result[0].transcript;
      }
      setInterim(pending.trim());
      const trimmed = settled.trim();
      if (trimmed) handler.current(trimmed);
    };

    instance.onerror = (event) => {
      if (FATAL.has(event.error)) {
        wanted.current = false;
        setDenied(event.error !== "audio-capture");
      }
    };

    instance.onend = () => {
      recognition.current = null;
      setInterim("");
      // A pause ends the session; start a new one so a sentence is not cut in half.
      if (wanted.current) launch();
      else setListening(false);
    };

    recognition.current = instance;
    try {
      instance.start();
    } catch {
      // Starting twice throws; the session already running is the one we want.
      recognition.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    wanted.current = false;
    setInterim("");
    setListening(false);
    const instance = recognition.current;
    recognition.current = null;
    instance?.stop();
  }, []);

  const start = useCallback(() => {
    if (!recognitionClass()) return;
    setDenied(false);
    wanted.current = true;
    setListening(true);
    launch();
  }, [launch]);

  useEffect(() => {
    setSupported(recognitionClass() !== null);
    return () => {
      wanted.current = false;
      recognition.current?.abort();
      recognition.current = null;
    };
  }, []);

  const toggle = useCallback(() => {
    if (wanted.current) stop();
    else start();
  }, [start, stop]);

  return { supported, listening, interim, denied, toggle, stop };
}
