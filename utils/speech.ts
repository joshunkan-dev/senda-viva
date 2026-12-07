const SPANISH_LANGUAGE_TAG = /^es(?:-|_|$)/i;

// SpeechSynthesisVoice has no gender metadata, so prefer common Spanish female voice names.
const FEMALE_VOICE_NAME =
  /\b(?:female|feminine|helena|sabina|dalia|laura|luc[ií]a|paulina|m[oó]nica|sof[ií]a|elvira|mar[ií]a|carmen|paloma|ximena|esperanza|valentina|ana|teresa|catalina|natalia|beatriz|marta|sonia|sara|eva|isabel|angela|ángela)\b/i;

export interface SpeechWordRange {
  start: number;
  end: number;
}

export function getSpeechWordRange(
  text: string,
  charIndex: number,
): SpeechWordRange | null {
  if (!Number.isFinite(charIndex)) return null;
  const index = Math.max(0, Math.min(text.length, Math.trunc(charIndex)));
  const word = text.slice(index).match(/[\p{L}\p{M}\d]+/u);
  if (!word || word.index === undefined) return null;

  const start = index + word.index;
  return {start, end: start + word[0].length};
}

export function findSpanishSpeechVoice(
  voices: readonly SpeechSynthesisVoice[],
  preferFemale = false,
): SpeechSynthesisVoice | undefined {
  const spanishVoices = voices.filter((voice) =>
    SPANISH_LANGUAGE_TAG.test(voice.lang),
  );

  if (preferFemale) {
    const femaleVoice = spanishVoices.find((voice) =>
      FEMALE_VOICE_NAME.test(voice.name),
    );
    if (femaleVoice) return femaleVoice;
  }

  return spanishVoices[0];
}
