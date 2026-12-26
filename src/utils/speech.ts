/**
 * Speak Portuguese text using Web Speech API.
 * Keeps a strong reference to the active utterance to prevent garbage collection in Chrome.
 */

// Keep a reference to the active utterance to prevent garbage collection in Chrome/Chromium
let activeUtterance: SpeechSynthesisUtterance | null = null;
let speechGeneration = 0;
let pendingVoicesListener: (() => void) | null = null;
let pendingVoicesTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSpeakTimer: ReturnType<typeof setTimeout> | null = null;

export interface SpeechOptions {
  rate?: number;
  onEnd?: () => void;
}

export interface SpeakAndScheduleOptions {
  rate?: number;
  postSpeechPauseMs?: number;
  minDelayMs?: number;
  fallbackMs?: number;
  onAdvance: () => void;
}

function clearPendingHooks(): void {
  if (pendingSpeakTimer !== null) {
    clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  if (pendingVoicesTimer !== null) {
    clearTimeout(pendingVoicesTimer);
    pendingVoicesTimer = null;
  }
  if (pendingVoicesListener && 'speechSynthesis' in window && window.speechSynthesis) {
    window.speechSynthesis.removeEventListener('voiceschanged', pendingVoicesListener);
    pendingVoicesListener = null;
  }
}

export function cancelSpeech(): void {
  speechGeneration += 1;
  clearPendingHooks();
  if ('speechSynthesis' in window && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  activeUtterance = null;
}

export function speakText(text: string, options: SpeechOptions = {}): void {
  if (!text || !text.trim()) {
    options.onEnd?.();
    return;
  }
  if (!('speechSynthesis' in window) || !window.speechSynthesis) {
    options.onEnd?.();
    return;
  }

  speechGeneration += 1;
  const gen = speechGeneration;
  clearPendingHooks();

  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    // Voices already loaded — speak immediately
    startUtterance(text, voices, options, gen);
  } else {
    // Chrome loads voices asynchronously; Safari/Firefox may never fire voiceschanged.
    // Wait up to 250ms for voiceschanged, then fall back to default pt-PT speech.
    let started = false;
    const triggerStart = () => {
      if (started) return;
      started = true;
      clearPendingHooks();
      if (gen !== speechGeneration) return;
      startUtterance(text, window.speechSynthesis.getVoices(), options, gen);
    };
    pendingVoicesListener = triggerStart;
    window.speechSynthesis.addEventListener('voiceschanged', triggerStart);
    pendingVoicesTimer = setTimeout(triggerStart, 250);
  }
}

/**
 * Speaks text in pt-PT and triggers `onAdvance` after speech ends plus a brief pause.
 * Includes a fallback timeout so browsers without TTS voices or silent playback never stall.
 * Returns a cleanup function that aborts speech and any pending advance timers.
 */
export function speakAndSchedule(text: string, options: SpeakAndScheduleOptions): () => void {
  const {
    rate = 0.85,
    postSpeechPauseMs = 350,
    minDelayMs = 650,
    fallbackMs = 2600,
    onAdvance,
  } = options;

  const startedAt = Date.now();
  let finished = false;
  let postTimer: ReturnType<typeof setTimeout> | null = null;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  const finishOnce = () => {
    if (finished) return;
    finished = true;
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    const remainingMin = Math.max(0, minDelayMs - (Date.now() - startedAt));
    const delay = Math.max(postSpeechPauseMs, remainingMin);
    postTimer = setTimeout(() => {
      postTimer = null;
      onAdvance();
    }, delay);
  };

  const cancel = () => {
    finished = true;
    if (postTimer !== null) {
      clearTimeout(postTimer);
      postTimer = null;
    }
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    cancelSpeech();
  };

  if (!('speechSynthesis' in window) || !window.speechSynthesis) {
    fallbackTimer = setTimeout(finishOnce, 750);
    return cancel;
  }

  fallbackTimer = setTimeout(finishOnce, fallbackMs);
  speakText(text, { rate, onEnd: finishOnce });

  return cancel;
}

function startUtterance(
  text: string,
  voices: SpeechSynthesisVoice[],
  options: SpeechOptions,
  gen: number,
): void {
  if (gen !== speechGeneration) return;

  let settled = false;
  const settleOnce = () => {
    if (settled) return;
    settled = true;
    if (gen === speechGeneration) {
      options.onEnd?.();
    }
  };

  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-PT';

    const portugueseVoice =
      voices.find((v) => v.lang.toLowerCase() === 'pt-pt') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('pt') && !v.lang.toLowerCase().includes('br')) ??
      voices.find((v) => v.name.toLowerCase().includes('portugal')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('pt')) ??
      voices.find((v) => v.name.toLowerCase().includes('portuguese'));

    if (portugueseVoice) utterance.voice = portugueseVoice;
    utterance.rate = options.rate ?? 0.85;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = null;
      settleOnce();
    };

    utterance.onerror = (event) => {
      if (activeUtterance === utterance) activeUtterance = null;
      if (event.error === 'interrupted' || event.error === 'canceled') return;
      if (event.error !== 'not-allowed') {
        console.warn('[Speech] error:', event.error, text);
      }
      settleOnce();
    };

    activeUtterance = utterance;

    // Chrome bug: cancel() + speak() in the same call stack silently drops the utterance.
    // Deferring speak() by one tick after cancel() ensures Chrome actually fires it.
    window.speechSynthesis.cancel();
    pendingSpeakTimer = setTimeout(() => {
      pendingSpeakTimer = null;
      if (gen === speechGeneration && activeUtterance === utterance) {
        window.speechSynthesis.speak(utterance);
      }
    }, 50);
  } catch (error) {
    console.error('[Speech] Web Speech API error:', error);
    settleOnce();
  }
}
