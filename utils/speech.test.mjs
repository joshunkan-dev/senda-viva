import assert from 'node:assert/strict';
import test from 'node:test';
import {findSpanishSpeechVoice, getSpeechWordRange} from './speech.ts';

const voice = (name, lang) => ({name, lang});

test('prefers a recognizable feminine Spanish voice for Ximena', () => {
  const defaultVoice = voice('Microsoft Pablo', 'es-ES');
  const feminineVoice = voice('Microsoft Helena', 'es-ES');
  const accentedFeminineVoice = voice('Microsoft Sofía', 'es-MX');

  assert.equal(
    findSpanishSpeechVoice([defaultVoice, feminineVoice], true),
    feminineVoice,
  );
  assert.equal(
    findSpanishSpeechVoice([defaultVoice, accentedFeminineVoice], true),
    accentedFeminineVoice,
  );
});

test('falls back to the first Spanish voice when none is identifiable as feminine', () => {
  const spanishVoice = voice('Google español', 'es-ES');

  assert.equal(
    findSpanishSpeechVoice(
      [voice('English Voice', 'en-US'), spanishVoice],
      true,
    ),
    spanishVoice,
  );
});

test('returns no voice when the browser has no Spanish voices', () => {
  assert.equal(
    findSpanishSpeechVoice([voice('English Voice', 'en-US')], true),
    undefined,
  );
});

test('finds Spanish words at speech boundary offsets', () => {
  const phrase = '¡Qué bonito día!';

  assert.deepEqual(getSpeechWordRange(phrase, 1), {start: 1, end: 4});
  assert.deepEqual(getSpeechWordRange(phrase, 4), {start: 5, end: 11});
  assert.equal(getSpeechWordRange(phrase, phrase.length), null);
});
