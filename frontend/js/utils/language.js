const KANNADA_RANGE = /[\u0C80-\u0CFF]/;
const HINDI_RANGE = /[\u0900-\u097F]/;
const KANNADA_TRANSLIT = /namaskara|namaste|naan|naanu|yen|beku|illa|aagbeku|hogbeku|banni|swagata/i;
const HINDI_TRANSLIT = /mujhe|chahiye|karna|maine|hai|hoon|nahi|kya|accha|theek|boliye|batao|doctor/i;

export function detectLanguageFromText(text) {
  const value = String(text || '');
  if (KANNADA_RANGE.test(value) || KANNADA_TRANSLIT.test(value)) {
    return { lang: 'Kannada', flag: '🇮🇳' };
  }
  if (HINDI_RANGE.test(value) || HINDI_TRANSLIT.test(value)) {
    return { lang: 'Hindi', flag: '🇮🇳' };
  }
  return { lang: 'English', flag: '🇬🇧' };
}
