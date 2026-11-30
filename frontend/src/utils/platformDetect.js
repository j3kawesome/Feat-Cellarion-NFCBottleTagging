/**
 * Platform / browser detection helpers.
 * Keep these lightweight — no UA-parser library, just the checks we
 * actually use. Memoised per-call; cheap to call anywhere.
 */

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  // iPadOS 13+ reports itself as macOS; disambiguate via touch support.
  (navigator.userAgent.includes('Mac') && 'ontouchend' in document);

// true for iOS Safari, Chrome for iOS, Firefox for iOS, etc.
// (all use WebKit on iOS, so NDEFReader is absent on all of them).
export const isIOSBrowser = () =>
  isIOS() && !/Android/.test(navigator.userAgent);

// true only on Android Chrome / Samsung Browser — the browsers that
// actually implement the Web NFC API today.
export const supportsWebNfc = () =>
  typeof window !== 'undefined' && 'NDEFReader' in window;
