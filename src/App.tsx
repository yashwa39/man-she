import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Mail,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LetterModal } from './components/LetterModal';
import { GardenEngine } from './scene/GardenEngine';
import { AudioEngine } from './scene/audioEngine';
import {
  BirthdayLetter,
  DEFAULT_LETTER,
  LETTER_STORAGE_KEY,
  MAGE_IMAGE_PATH,
  SceneSnapshot,
} from './scene/types';

function loadSavedLetter(): BirthdayLetter {
  try {
    const raw = window.localStorage.getItem(LETTER_STORAGE_KEY);
    if (!raw) return DEFAULT_LETTER;
    const parsed = JSON.parse(raw) as Partial<BirthdayLetter>;
    if (
      typeof parsed.salutation === 'string' &&
      Array.isArray(parsed.paragraphs) &&
      parsed.paragraphs.length > 0 &&
      typeof parsed.closing === 'string' &&
      typeof parsed.signature === 'string'
    ) {
      return {
        salutation: parsed.salutation,
        paragraphs: parsed.paragraphs.map(String),
        closing: parsed.closing,
        signature: parsed.signature,
      };
    }
  } catch {
    // Ignore storage read issues
  }
  return DEFAULT_LETTER;
}

const INITIAL_SNAPSHOT: SceneSnapshot = {
  phase: 'idle',
  elapsed: 0,
  progress: 0,
  isComplete: false,
};

function getActCaption(phase: SceneSnapshot['phase'], elapsed: number): string | null {
  if (phase === 'charge' && elapsed >= 0.6 && elapsed < 3.8) {
    return 'A quiet wish gathers light.';
  }
  if (phase === 'circle' && elapsed >= 4.2 && elapsed < 7.2) {
    return 'Golden runes awaken across the dusk.';
  }
  if (phase === 'bloom' && elapsed >= 7.8 && elapsed < 12.0) {
    return 'And the meadow bursts into blossom.';
  }
  return null;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GardenEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);

  const [snapshot, setSnapshot] = useState<SceneSnapshot>(INITIAL_SNAPSHOT);
  const [webglError, setWebglError] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [letter, setLetter] = useState<BirthdayLetter>(() => loadSavedLetter());

  const handleSnapshot = useCallback((next: SceneSnapshot) => {
    setSnapshot(next);
    audioRef.current?.updateTimeline(next.elapsed, next.phase);
  }, []);

  useEffect(() => {
    const audio = new AudioEngine();
    audioRef.current = audio;

    const mount = mountRef.current;
    if (!mount) return () => audio.dispose();

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    try {
      const engine = new GardenEngine({
        container: mount,
        reducedMotion,
        onSnapshot: handleSnapshot,
        onContextLost: () => setWebglError(true),
      });
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, [handleSnapshot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        letterOpen ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h' && snapshot.isComplete) {
        setControlsCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [letterOpen, snapshot.isComplete]);

  const handlePlay = () => {
    audioRef.current?.unlockAndStart();
    audioRef.current?.setMuted(isMuted);
    setControlsCollapsed(false);
    setLetterOpen(false);
    if (webglError) {
      setSnapshot({ phase: 'reveal', elapsed: 16.5, progress: 1, isComplete: true });
      return;
    }
    engineRef.current?.startSequence();
  };

  const handleReplay = () => {
    setLetterOpen(false);
    setControlsCollapsed(false);
    audioRef.current?.unlockAndStart();
    audioRef.current?.setMuted(isMuted);
    engineRef.current?.replay();
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    audioRef.current?.setMuted(next);
  };

  const handleSaveLetter = (next: BirthdayLetter) => {
    setLetter(next);
    try {
      window.localStorage.setItem(LETTER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write issues
    }
  };

  const handleResetLetter = () => {
    setLetter(DEFAULT_LETTER);
    try {
      window.localStorage.removeItem(LETTER_STORAGE_KEY);
    } catch {
      // Ignore storage removal issues
    }
  };

  const showOpening = snapshot.phase === 'idle' && !snapshot.isComplete;
  const showReveal = snapshot.phase === 'reveal' || snapshot.isComplete;
  const actCaption = getActCaption(snapshot.phase, snapshot.elapsed);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#211534] text-[#fff6ec]">
      {/* Crisp nearest-neighbor pixel-art 3D WebGL canvas */}
      <div ref={mountRef} className="pixel-canvas absolute inset-0 z-0" aria-hidden="true" />

      {/* Graceful non-WebGL sunset fallback */}
      {webglError && (
        <div
          className="absolute inset-0 z-0 flex flex-col items-center justify-end overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, #322152 0%, #9b4875 38%, #ff9368 68%, #ffd88a 82%, #6d8448 100%)',
          }}
        >
          <img
            src={MAGE_IMAGE_PATH}
            alt="Elf mage holding her red-gem staff"
            referrerPolicy="no-referrer"
            className="pixelated max-h-[72vh] w-auto object-contain mb-8"
          />
        </div>
      )}

      {/* Gentle upper sunset scrim strictly for crisp reveal text contrast */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-[36vh] z-10 transition-opacity duration-700 ${
          showReveal ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'linear-gradient(180deg, rgba(36,20,56,0.52) 0%, rgba(36,20,56,0.18) 60%, rgba(36,20,56,0) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Light bottom scrim during opening shot only */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-[36vh] z-10 transition-opacity duration-500 ${
          showOpening ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'linear-gradient(0deg, rgba(30,17,46,0.72) 0%, rgba(30,17,46,0.28) 58%, rgba(30,17,46,0) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Top-right sound button during active spell playback */}
      {!showOpening && !showReveal && (
        <div className="absolute top-5 right-5 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="pixel-btn inline-flex items-center gap-2 px-3.5 py-2 text-xs font-display text-[#fff4e6] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd484]"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-[#ffd484]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#ffd484]" aria-hidden="true" />
            )}
            <span>{isMuted ? 'Unmute' : 'Mute'}</span>
          </button>
        </div>
      )}

      {/* OPENING STATE */}
      <div
        className={`absolute inset-x-0 bottom-10 sm:bottom-12 z-20 flex flex-col items-center text-center px-6 transition-all duration-500 ${
          showOpening
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-6 pointer-events-none'
        }`}
      >
        <p className="font-display text-xs sm:text-sm text-[#ffd894] pixel-text-shadow-sm mb-2">
          For Manshi Didi
        </p>
        <h1 className="font-display text-2xl sm:text-5xl font-bold text-[#fff8ee] leading-[1.15] [text-wrap:balance] pixel-text-shadow">
          A Garden in Full Bloom
        </h1>
        <p className="mt-2.5 text-xl sm:text-2xl text-[#ffe9dc] max-w-md leading-snug pixel-text-shadow-sm">
          Turn up your sound and watch the sunset spell unfold.
        </p>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={handlePlay}
            className="pixel-btn-gold inline-flex items-center gap-2.5 px-6 py-3 font-display text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fff6ec]"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>Play Tribute</span>
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="pixel-btn inline-flex items-center justify-center w-11 h-11 text-[#fff3e2] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd484]"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-[#ffd484]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#ffd484]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* ACT CAPTION during spell choreography */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-10 z-20 flex justify-center px-6 transition-opacity duration-500 ${
          actCaption ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p className="text-2xl sm:text-3xl text-[#fff5ea] pixel-text-shadow-sm tracking-wide">
          {actCaption ?? ''}
        </p>
      </div>

      {/* GRAND ZOOM-OUT REVEAL HEADLINE */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-[7vh] sm:top-[9vh] z-20 flex flex-col items-center text-center px-6 transition-all duration-700 ${
          showReveal ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
        }`}
      >
        <p className="font-display text-[11px] sm:text-xs text-[#ffdca0] mb-2 pixel-text-shadow-sm">
          Beneath a thousand falling blossoms
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#fff9f2] leading-[1.16] max-w-4xl [text-wrap:balance] pixel-text-shadow">
          Happy Birthday, Manshi Didi
        </h1>
        <p className="mt-2.5 text-xl sm:text-2xl text-[#ffeadf] max-w-xl leading-snug pixel-text-shadow-sm">
          May every season ahead bloom with warmth, laughter, and quiet magic.
        </p>
      </div>

      {/* Stepped pixel progress hairline along bottom edge while playing */}
      {!showOpening && !showReveal && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 h-1.5 z-20 bg-[#211534]/80">
          <div
            className="h-full bg-[#ffd484] transition-all duration-150 ease-linear"
            style={{ width: `${Math.round(snapshot.progress * 100)}%` }}
          />
        </div>
      )}

      {/* COLLAPSIBLE PIXEL-ART BOTTOM CONTROL DOCK */}
      {showReveal && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 max-w-[94vw]">
          <button
            type="button"
            onClick={() => setControlsCollapsed((prev) => !prev)}
            className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1 font-display text-[10px] text-[#ffe5bd] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd484]"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hide Controls</span>
              </>
            )}
          </button>

          <div
            className={`transition-all duration-200 origin-bottom ${
              controlsCollapsed
                ? 'opacity-0 translate-y-4 pointer-events-none h-0 overflow-hidden'
                : 'opacity-100 translate-y-0 pointer-events-auto'
            }`}
          >
            <div className="pixel-panel flex items-center gap-2 px-3 py-2">
              <button
                type="button"
                onClick={() => setLetterOpen(true)}
                className="pixel-btn-gold inline-flex items-center gap-2 px-4 py-2 font-display text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fff6ec]"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>Read Letter</span>
              </button>

              <span className="h-6 w-0.5 bg-[#ffd484]/35 shrink-0" aria-hidden="true" />

              <button
                type="button"
                onClick={handleReplay}
                className="pixel-btn inline-flex items-center gap-2 px-3.5 py-2 font-display text-xs text-[#fff4e8] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd484]"
              >
                <RotateCcw className="w-4 h-4 text-[#ffd484]" aria-hidden="true" />
                <span>Replay</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="pixel-btn inline-flex items-center gap-2 px-3.5 py-2 font-display text-xs text-[#fff4e8] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd484]"
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-[#ffd484]" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#ffd484]" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{isMuted ? 'Unmute' : 'Mute'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <LetterModal
        isOpen={letterOpen}
        letter={letter}
        onClose={() => setLetterOpen(false)}
        onSave={handleSaveLetter}
        onReset={handleResetLetter}
      />
    </div>
  );
}
