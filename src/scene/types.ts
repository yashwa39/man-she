export type PlaybackPhase = 'idle' | 'charge' | 'circle' | 'bloom' | 'reveal';

export interface SceneSnapshot {
  phase: PlaybackPhase;
  elapsed: number;
  progress: number;
  isComplete: boolean;
}

export interface BirthdayLetter {
  salutation: string;
  paragraphs: string[];
  closing: string;
  signature: string;
}

export const MAGE_IMAGE_PATH =
  `${import.meta.env.BASE_URL}assets/aistudio/WhatsApp_Image_2026-12-27_at_21.50.31_5d74964b.jpeg`;

export const TIMELINE_DURATION = 16.5;

export const LETTER_STORAGE_KEY = 'manshi_didi_birthday_letter_v1';

export const DEFAULT_LETTER: BirthdayLetter = {
  salutation: 'Dearest Manshi Didi,',
  paragraphs: [
    'On this golden evening, I wished for a garden vast enough to hold even a fraction of the warmth, kindness, and quiet grace you bring into every room you enter.',
    'May this new year bloom around you like cherry blossoms at sunset—soft in its peaceful mornings, radiant in its proudest milestones, and surrounded always by laughter and the people who adore you most.',
    'Thank you for being a steady light, a gentle guide, and someone whose presence makes ordinary days feel worth remembering. Wherever your path leads next, may it always be lined with wonder and petals in the wind.',
  ],
  closing: 'With all my love and brightest wishes,',
  signature: 'Your sibling',
};
