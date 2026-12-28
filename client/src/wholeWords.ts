/**
 * Keeps a word on one line. A card is narrow, and with `overflow-wrap: anywhere` a word that is
 * a pixel too wide loses its last letter to the next line. How wide a word is depends on the
 * font of the device, so it is measured on the screen and not counted in letters.
 *
 * The type gets smaller until the word fits. If it would get smaller than WHOLE_PX, the word
 * breaks at the soft hyphens that `syllables` puts into it, with a hyphen at the end of the line.
 */
const WHOLE_PX = 12;
const MIN_PX = 8;
const SHY = '\u00ad';

const V = 'aeiouyàáâãäåæèéêëìíîïòóôõöøœùúûüýāēīōūőűıαεηιουωάέήίόύώϊϋΐΰаеёиоуыэюяєіїաեէըիոօև';
// Letters that begin a syllable together: "pho-to-graph", "фо-то-гра-фия".
const ONSET = 'sch[rlmnw]?|str|ств|թյ|ch|sh|th|ph|qu|lj|nj|dž|[bcdfgkptбвгґдкпстфхβγδθκπτφχ][rlрлρλ]|(?![ьъ])\\p{L}';
const VOWEL = new RegExp(`[${V}]`, 'iu');
const LAST_ONSET = new RegExp(`(?:${ONSET})$`, 'iu');
const HYPHENATED = /[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Armenian}]{7,}/gu;

/** Puts a soft hyphen between the syllables of every long word. It shows only where a line ends. */
export function syllables(text: string): string {
  if (!text) return text;
  return text.normalize('NFC').replace(HYPHENATED, (word) => {
    const cuts: number[] = [];
    let last = 0;
    for (let i = 1; i < word.length; i += 1) {
      if (!VOWEL.test(word[i]!) || VOWEL.test(word[i - 1]!)) continue;
      const at = word.slice(last, i).search(LAST_ONSET) + last;
      if (at - last >= 2 && word.length - at >= 2 && VOWEL.test(word.slice(last, at))) {
        cuts.push(at);
        last = at;
      }
    }
    return cuts.reduceRight((out, at) => out.slice(0, at) + SHY + out.slice(at), word);
  });
}

const SQUARE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;

function fit(el: HTMLElement): boolean {
  const { style } = el;
  style.fontSize = '';
  style.hyphens = 'none';
  const text = el.textContent ?? '';
  // Japanese and Chinese words hold together too, a sentence without spaces does not.
  style.wordBreak = (text.match(SQUARE)?.length ?? 0) > 8 ? '' : 'keep-all';

  // The computed width keeps the fractions of a pixel and ignores transforms: a card may be mid-flip.
  const width = () => Number.parseFloat(getComputedStyle(el).width);
  const base = Number.parseFloat(getComputedStyle(el).fontSize);
  if (!(width() > 0) || !(base > 0)) return false;

  const needed = () => {
    const { width: own, minWidth, maxWidth, flexShrink, overflowWrap } = style;
    style.width = 'min-content';
    style.minWidth = '0';
    style.maxWidth = 'none';
    style.flexShrink = '0';
    style.overflowWrap = 'normal';
    const result = width();
    Object.assign(style, { width: own, minWidth, maxWidth, flexShrink, overflowWrap });
    return result;
  };
  const shrink = (floor: number, fits: () => boolean): boolean => {
    let size = base;
    style.fontSize = '';
    while (!fits()) {
      if (size <= floor) return false;
      size = Math.max(floor, size - 0.5);
      style.fontSize = `${size}px`;
    }
    return true;
  };
  const wide = () => needed() <= width() + 0.02;

  if (shrink(Math.min(base, WHOLE_PX), wide)) return true;
  if (!text.includes(SHY)) {
    shrink(MIN_PX, wide);
    return true;
  }
  style.hyphens = 'manual';
  // One line more than there are words, or a long word becomes a column of syllables.
  // A reading under the word is an element of its own and may break once too.
  const lines = text.trim().split(/\s+/).length + 1 + el.childElementCount;
  const short = () => {
    const computed = getComputedStyle(el);
    const line = Number.parseFloat(computed.lineHeight) || Number.parseFloat(computed.fontSize) * 1.2;
    const padding = Number.parseFloat(computed.paddingTop) + Number.parseFloat(computed.paddingBottom);
    return el.scrollHeight - padding < line * (lines + 0.5);
  };
  shrink(MIN_PX, () => wide() && short());
  return true;
}

/** Fits every element that matches the selector, now and whenever its text or its room changes. */
export function keepWordsWhole(selector: string): void {
  let done = new WeakMap<Element, string>();
  const watched = new WeakSet<Element>();
  const run = () => {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const parent = el.parentElement;
      if (!parent) continue;
      if (!watched.has(parent)) {
        watched.add(parent);
        sizes.observe(parent);
      }
      const key = `${el.textContent}|${el.className}|${parent.className}|${parent.clientWidth}|${window.innerWidth}`;
      if (done.get(el) !== key && fit(el)) done.set(el, key);
    }
  };
  const sizes = new ResizeObserver(run);
  // Runs before the next paint, so the word is never seen cut.
  new MutationObserver(run).observe(document.body, {
    subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'],
  });
  document.fonts?.addEventListener('loadingdone', () => {
    done = new WeakMap();
    run();
  });
  run();
}
