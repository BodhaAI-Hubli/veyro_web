"use client";

import { useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { IconButton } from "@/components/ui";

type Props = {
  onResult: (text: string) => void;
};

type SpeechRecognitionResult = {
  results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
};

type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionResult) => void) | null;
  start: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export default function VoiceSearchButton({ onResult }: Props) {
  const [listening, setListening] = useState(false);

  function startVoiceSearch() {
    const browser = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    const Recognition =
      browser.SpeechRecognition ?? browser.webkitSpeechRecognition;

    if (!Recognition) {
      alert("Voice search is not supported in this browser. Try Chrome.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) onResult(transcript);
    };

    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  }

  return (
    <IconButton
      onClick={startVoiceSearch}
      aria-label={listening ? "Listening" : "Voice search"}
      title={listening ? "Listening..." : "Voice search"}
      variant={listening ? "accent" : "surface"}
    >
      {listening ? <MicOff size={19} /> : <Mic size={19} />}
    </IconButton>
  );
}
