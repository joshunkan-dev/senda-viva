import assert from 'node:assert/strict';
import test from 'node:test';
import {
  meetsMinimumSpeechAccuracy,
  meetsPassportRequirements,
  PRONUNCIATION_POINTS_REQUIRED,
} from './gameProgress.ts';

const allStamps = {malabo: true, antigua: true, lapaz: true};

test('requires at least 80% speech accuracy', () => {
  assert.equal(meetsMinimumSpeechAccuracy(0.79), false);
  assert.equal(meetsMinimumSpeechAccuracy(0.8), true);
});

test('requires every regional stamp and 400 pronunciation points', () => {
  assert.equal(
    meetsPassportRequirements(allStamps, PRONUNCIATION_POINTS_REQUIRED - 1),
    false,
  );
  assert.equal(meetsPassportRequirements(allStamps, 400), true);
  assert.equal(
    meetsPassportRequirements({...allStamps, lapaz: false}, 500),
    false,
  );
});
