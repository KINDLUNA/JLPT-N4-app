import { describe, expect, it } from 'vitest';
import n5 from '../data/n5-vocab.json';
import n4 from '../data/n4-vocab.json';
import { kanaWords, mutations, toRomaji, wordQuestion } from './kanaword';
import type { Item } from './types';

describe('toRomaji', () => {
  it('촉음·장음·요음', () => {
    const cases: [string, string][] = [['がっこう', 'gakkou'], ['きって', 'kitte'], ['コーヒー', 'koohii'], ['しゃしん', 'shashin'], ['ちょっと', 'chotto'], ['まっちゃ', 'matcha'], ['ラーメン', 'raamen'], ['おかあさん', 'okaasan'], ['せんせい', 'sensei'], ['じゅぎょう', 'jugyou']];
    for (const [k, r] of cases) expect(toRomaji(k), k).toBe(r);
  });
  it('표에 없는 글자·끝 촉음은 undefined', () => {
    expect(toRomaji('パーティー')).toBeUndefined(); // ティ
    expect(toRomaji('あっ')).toBeUndefined();
  });
});

describe('mutations', () => {
  it('촉음 빼기·넣기, 장음 줄이기·늘이기, 요음·탁음', () => {
    expect(mutations('がっこう')).toEqual(expect.arrayContaining(['がこう', 'がっこ']));
    expect(mutations('おばさん')).toContain('おばあさん');
    expect(mutations('コーヒー')).toContain('コヒー');
    expect(mutations('きょう')).toContain('きよう');
    expect(mutations('かさ')).toContain('がさ');
    expect(mutations('ばす')).toContain('はす');
    expect(mutations('ただ')).toEqual(expect.arrayContaining(['だだ', 'たた']));
    expect(mutations('パン')).toContain('ハン');
    expect(mutations('テレビ')).toEqual(expect.arrayContaining(['デレビ', 'テレヒ']));
    expect(mutations('きて')).toContain('きって');
  });
});

describe('wordQuestion (실제 데이터)', () => {
  const all = [...n5, ...n4] as Item[];
  for (const script of ['hiragana', 'katakana'] as const) {
    it(`${script}: 단어마다 보기 4개·중복 없음·정답 1개`, () => {
      const words = kanaWords(all, script);
      expect(words.length).toBeGreaterThan(script === 'hiragana' ? 1000 : 60);
      for (const w of words) {
        const q = wordQuestion(w, words);
        expect(q, w.kana).toBeDefined();
        expect(new Set(q!.options).size).toBe(4);
        expect(q!.options.filter((o) => o === q!.answer)).toHaveLength(1);
      }
    });
  }
});
