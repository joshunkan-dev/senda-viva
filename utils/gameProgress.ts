export const MINIMUM_SPEECH_ACCURACY = 0.8;
export const PRONUNCIATION_POINTS_REQUIRED = 400;

export interface RegionalStamps {
  malabo: boolean;
  antigua: boolean;
  lapaz: boolean;
}

export function hasAllRegionalStamps(stamps: RegionalStamps): boolean {
  return stamps.malabo && stamps.antigua && stamps.lapaz;
}

export function meetsMinimumSpeechAccuracy(accuracy: number): boolean {
  return accuracy >= MINIMUM_SPEECH_ACCURACY;
}

export function meetsPassportRequirements(
  stamps: RegionalStamps,
  pronunciationPoints: number,
): boolean {
  return (
    hasAllRegionalStamps(stamps) &&
    pronunciationPoints >= PRONUNCIATION_POINTS_REQUIRED
  );
}
