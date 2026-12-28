import { useEffect, useState } from 'react';
import { Check, Pencil, RotateCcw, X } from 'lucide-react';
import { BirthdayLetter, DEFAULT_LETTER } from '../scene/types';

interface LetterModalProps {
  isOpen: boolean;
  letter: BirthdayLetter;
  onClose: () => void;
  onSave: (next: BirthdayLetter) => void;
  onReset: () => void;
}

function PixelSakuraSprig() {
  return (
    <svg
      viewBox="0 0 90 22"
      className="w-44 h-11 mx-auto pixelated"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Stepped pixel branch */}
      <rect x="6" y="15" width="16" height="2" fill="#6b3e44" />
      <rect x="20" y="13" width="22" height="2" fill="#6b3e44" />
      <rect x="40" y="11" width="26" height="2" fill="#6b3e44" />
      <rect x="64" y="12" width="20" height="2" fill="#6b3e44" />
      <rect x="34" y="9" width="4" height="2" fill="#6b3e44" />
      <rect x="36" y="7" width="6" height="2" fill="#6b3e44" />

      {/* Left pixel blossom */}
      <rect x="21" y="10" width="8" height="8" fill="#8e3b5c" />
      <rect x="23" y="9" width="4" height="10" fill="#ffb8d6" />
      <rect x="20" y="12" width="10" height="4" fill="#ffd8ea" />
      <rect x="23" y="12" width="4" height="4" fill="#fff4f9" />
      <rect x="24" y="13" width="2" height="2" fill="#f5b83d" />

      {/* Center top pixel blossom */}
      <rect x="42" y="3" width="8" height="8" fill="#8e3b5c" />
      <rect x="44" y="2" width="4" height="10" fill="#ffa8cc" />
      <rect x="41" y="5" width="10" height="4" fill="#ffd8ea" />
      <rect x="44" y="5" width="4" height="4" fill="#ffffff" />
      <rect x="45" y="6" width="2" height="2" fill="#f5b83d" />

      {/* Right pixel blossom */}
      <rect x="66" y="8" width="6" height="6" fill="#8e3b5c" />
      <rect x="68" y="7" width="2" height="8" fill="#ffb8d6" />
      <rect x="65" y="10" width="8" height="2" fill="#ffe1ee" />
      <rect x="68" y="10" width="2" height="2" fill="#f5b83d" />

      {/* Floating petal pixels */}
      <rect x="12" y="6" width="3" height="2" fill="#ffb8d6" />
      <rect x="78" y="17" width="3" height="2" fill="#ffd1e5" />
    </svg>
  );
}

export function LetterModal({ isOpen, letter, onClose, onSave, onReset }: LetterModalProps) {
  const [editing, setEditing] = useState(false);
  const [salutation, setSalutation] = useState(letter.salutation);
  const [bodyText, setBodyText] = useState(letter.paragraphs.join('\n\n'));
  const [closing, setClosing] = useState(letter.closing);
  const [signature, setSignature] = useState(letter.signature);

  useEffect(() => {
    setSalutation(letter.salutation);
    setBodyText(letter.paragraphs.join('\n\n'));
    setClosing(letter.closing);
    setSignature(letter.signature);
  }, [letter, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setEditing(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = () => {
    const cleanedParagraphs = bodyText
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    onSave({
      salutation: salutation.trim() || DEFAULT_LETTER.salutation,
      paragraphs: cleanedParagraphs.length > 0 ? cleanedParagraphs : DEFAULT_LETTER.paragraphs,
      closing: closing.trim() || DEFAULT_LETTER.closing,
      signature: signature.trim() || DEFAULT_LETTER.signature,
    });
    setEditing(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-[#1b1029]/72 transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="birthday-letter-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pixel-letter-card relative w-full max-w-xl max-h-[88vh] flex flex-col text-[#2c1a28] overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b-2 border-[#381d2c]/20 bg-[#f6e6cf]">
          <span className="font-display text-xs font-bold text-[#783850]">A Birthday Note</span>
          <div className="flex items-center gap-2">
            {!editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border-2 border-[#6e3a46]/35 bg-[#fff8ec] font-display text-[10px] font-bold text-[#6e3a46] hover:bg-[#ffecd4] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8e3b46]"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                Edit Message
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close letter"
              className="inline-flex items-center justify-center w-8 h-8 border-2 border-[#6e3a46]/35 bg-[#fff8ec] text-[#5e3a42] hover:bg-[#ffecd4] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8e3b46]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="letter-scroll overflow-y-auto px-6 sm:px-9 py-6">
          <div className="mb-4">
            <PixelSakuraSprig />
          </div>

          {!editing ? (
            <div className="space-y-4">
              <h2
                id="birthday-letter-heading"
                className="font-display text-lg sm:text-xl font-bold text-[#3f1e2e] leading-snug"
              >
                {letter.salutation}
              </h2>

              <div className="space-y-4 text-2xl sm:text-[26px] leading-[1.35] text-[#3a2330]">
                {letter.paragraphs.map((paragraph, index) => (
                  <p key={index} className="select-text">
                    {paragraph}
                  </p>
                ))}
              </div>

              <div className="pt-4 border-t-2 border-[#381d2c]/15">
                <p className="text-2xl text-[#7a3f56]">{letter.closing}</p>
                <p className="font-display text-base sm:text-lg font-bold text-[#3f1e2e] mt-1">
                  {letter.signature}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <h2 id="birthday-letter-heading" className="sr-only">
                Edit Birthday Letter
              </h2>
              <div>
                <label
                  htmlFor="letter-salutation"
                  className="block font-display text-[11px] font-bold text-[#6f4852] mb-1.5"
                >
                  Greeting
                </label>
                <input
                  id="letter-salutation"
                  type="text"
                  value={salutation}
                  onChange={(e) => setSalutation(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#fffdf8] border-2 border-[#5c3042] text-[#2c1a28] text-xl focus:outline-none focus:border-[#a84162]"
                />
              </div>

              <div>
                <label
                  htmlFor="letter-body"
                  className="block font-display text-[11px] font-bold text-[#6f4852] mb-1.5"
                >
                  Message (blank line between paragraphs)
                </label>
                <textarea
                  id="letter-body"
                  rows={6}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#fffdf8] border-2 border-[#5c3042] text-[#2c1a28] text-xl leading-snug focus:outline-none focus:border-[#a84162] resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="letter-closing"
                    className="block font-display text-[11px] font-bold text-[#6f4852] mb-1.5"
                  >
                    Closing Line
                  </label>
                  <input
                    id="letter-closing"
                    type="text"
                    value={closing}
                    onChange={(e) => setClosing(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#fffdf8] border-2 border-[#5c3042] text-[#2c1a28] text-xl focus:outline-none focus:border-[#a84162]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="letter-signature"
                    className="block font-display text-[11px] font-bold text-[#6f4852] mb-1.5"
                  >
                    Signature
                  </label>
                  <input
                    id="letter-signature"
                    type="text"
                    value={signature}
                    onChange={(e) => setSignature(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#fffdf8] border-2 border-[#5c3042] text-[#2c1a28] text-xl focus:outline-none focus:border-[#a84162]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#f2dfc7] border-t-2 border-[#381d2c]/20">
          {!editing ? (
            <>
              <span className="font-display text-[10px] text-[#783850]">
                Happy Birthday, Manshi Didi
              </span>
              <button
                type="button"
                onClick={onClose}
                className="pixel-btn-gold px-4 py-2 font-display text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6f2d42]"
              >
                Return to Garden
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setEditing(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[#6f4852]/35 bg-[#fff8ec] font-display text-[10px] text-[#6f4852] hover:bg-[#ffecd4] cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Default
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-3.5 py-2 border-2 border-[#6f4852]/35 bg-[#fff8ec] font-display text-[10px] text-[#5e3a42] hover:bg-[#ffecd4] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="pixel-btn-gold inline-flex items-center gap-1.5 px-4 py-2 font-display text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Save
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
