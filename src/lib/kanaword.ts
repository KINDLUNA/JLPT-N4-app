// 가나 단어 읽기 연습: 단어를 로마자로 읽기. 오답은 촉음·장음·요음·탁음·닮은 글자를 살짝 바꿔서 만든다
import kanaData from '../data/kana.json';
import { shuffle } from './kana';
import type { Item } from './types';

const ROMAJI = new Map(kanaData.map((k) => [k.front, k.reading]));

/** 가나 → 로마자 (장음은 모음 반복: コーヒー → koohii). 표에 없는 글자가 있으면 undefined */
export function toRomaji(kana: string): string | undefined {
  let out = '';
  let gem = false; // 촉음: 다음 자음 겹침
  for (let i = 0; i < kana.length; i++) {
    const ch = kana[i];
    if (ch === 'っ' || ch === 'ッ') {
      if (gem || i === kana.length - 1) return;
      gem = true;
      continue;
    }
    if (ch === 'ー') {
      const v = out.at(-1);
      if (!v || !'aeiou'.includes(v)) return;
      out += v;
      continue;
    }
    const two = ROMAJI.get(kana.slice(i, i + 2));
    const r = two ?? ROMAJI.get(ch);
    if (!r) return;
    if (two) i++;
    if (gem) {
      if (!/^[kstcpgzdbfhmr]/.test(r)) return;
      out += r.startsWith('ch') ? 't' : r[0];
      gem = false;
    }
    out += r;
  }
  return gem ? undefined : out;
}

const HIRA = /^[ぁ-ゖー]+$/;
const KATA = /^[ァ-ヺー]+$/;

/** 연습할 단어: 히라가나는 읽기(또는 가나 표기), 가타카나는 가타카나 표기 단어 */
export function kanaWords(items: Item[], script: 'hiragana' | 'katakana'): { kana: string; item: Item }[] {
  return items
    .filter((i) => i.kind === 'vocab')
    .map((item) => ({ item, kana: script === 'katakana' ? item.front : (item.reading ?? item.front) }))
    .filter(({ kana }) => (script === 'katakana' ? KATA : HIRA).test(kana) && kana.length >= 2 && toRomaji(kana));
}

const SMALL: Record<string, string> = { ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', ャ: 'ヤ', ュ: 'ユ', ョ: 'ヨ' };
const BIG = Object.fromEntries(Object.entries(SMALL).map(([a, b]) => [b, a]));
const CONFUSE = ['さち', 'ぬめ', 'ねれわ', 'るろ', 'はほ', 'いり', 'こに', 'きさ', 'シツ', 'ソン', 'クワケ', 'ウワ', 'アマ', 'チテ', 'ノメ', 'コユ'];
const VOWEL_KANA: Record<string, string> = { a: 'あ', i: 'い', u: 'う', e: 'い', o: 'う' }; // 장음 표기: えい·おう

// 탁음·반탁음 짝: 청음 → 탁음, 탁음·반탁음 → 청음
const VOICE = new Map<string, string>();
const PAIRS = 'かがきぎくぐけげこごさざしじすずせぜそぞただちぢつづてでとどはばひびふぶへべほぼ';
for (let i = 0; i < PAIRS.length; i += 2) {
  for (const shift of [0, 0x60]) {
    const [a, b] = [PAIRS[i], PAIRS[i + 1]].map((c) => String.fromCodePoint(c.codePointAt(0)! + shift)); // +0x60 = 가타카나
    VOICE.set(a, b);
    VOICE.set(b, a);
  }
}
for (const [p, h] of [...'ぱはぴひぷふぺへぽほパハピヒプフペヘポホ'.matchAll(/../g)].map((m) => [...m[0]])) VOICE.set(p, h);

/** 한 글자만 살짝 바꾼 오답 후보들 (가나 문자열) */
export function mutations(kana: string): string[] {
  const out: string[] = [];
  const kata = KATA.test(kana);
  for (let i = 0; i < kana.length; i++) {
    const ch = kana[i];
    const before = kana.slice(0, i);
    const after = kana.slice(i + 1);
    if (ch === 'っ' || ch === 'ッ' || ch === 'ー') out.push(before + after); // 촉음·장음 빼기
    if (SMALL[ch]) out.push(before + SMALL[ch] + after); // きょ → きよ
    if (BIG[ch] && i > 0) out.push(before + BIG[ch] + after); // びよ → びょ
    const d = VOICE.get(ch);
    if (d) out.push(before + d + after);
    for (const g of CONFUSE) if (g.includes(ch)) for (const o of g) if (o !== ch) out.push(before + o + after);
    if (i > 0) {
      const r = toRomaji(ch);
      if (r && /^[kstcp]/.test(r) && !'っッ'.includes(kana[i - 1])) out.push(before + (kata ? 'ッ' : 'っ') + ch + after); // 촉음 넣기
      const prev = toRomaji(kana[i - 1]);
      const v = prev?.at(-1);
      // 장음 줄이기 (おばあさん → おばさん, がっこう → がっこ)
      if (v && !kata && VOWEL_KANA[v] === ch) out.push(before + after);
    }
    // 장음 늘이기 (おばさん → おばあさん, コヒー → コーヒー)
    const v = toRomaji(ch)?.at(-1);
    if (v && 'aeiou'.includes(v) && !SMALL[kana[i + 1]] && kana[i + 1] !== 'ー') out.push(kana.slice(0, i + 1) + (kata ? 'ー' : VOWEL_KANA[v]) + after);
  }
  return out;
}

export interface WordQuestion {
  kana: string;
  item: Item;
  answer: string;
  options: string[];
}

export function wordQuestion(w: { kana: string; item: Item }, others: { kana: string }[], rand = Math.random): WordQuestion | undefined {
  const answer = toRomaji(w.kana)!;
  const seen = new Set([answer]);
  const wrong: string[] = [];
  const take = (k: string) => {
    const r = toRomaji(k);
    if (r && !seen.has(r)) {
      seen.add(r);
      wrong.push(r);
    }
  };
  shuffle(mutations(w.kana), rand).forEach(take);
  if (wrong.length < 3) shuffle(others.filter((o) => Math.abs(o.kana.length - w.kana.length) <= 1), rand).forEach((o) => take(o.kana));
  if (wrong.length < 3) return;
  return { kana: w.kana, item: w.item, answer, options: shuffle([answer, ...wrong.slice(0, 3)], rand) };
}
