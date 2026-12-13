import { describe, expect, it } from 'vitest';
import kana from '../data/kana.json';
import type { Item } from './types';
import { label, options, pickNext } from './kana';

const all = kana as Item[];
const hira = all.filter((k) => k.tags?.includes('hiragana'));
const find = (f: string) => all.find((k) => k.front === f)!;

describe('kana data', () => {
  it('히라가나·가타카나 각 104자, id 중복 없음', () => {
    expect(hira.length).toBe(104);
    expect(all.length).toBe(208);
    expect(new Set(all.map((k) => k.id)).size).toBe(208);
  });
});

describe('options', () => {
  it('정답 포함, 4개, 표시 라벨 중복 없음 (じ에 ぢ 안 섞임)', () => {
    for (let i = 0; i < 200; i++) {
      const opts = options(find('じ'), hira);
      expect(opts).toHaveLength(4);
      expect(opts).toContain(find('じ'));
      expect(new Set(opts.map(label)).size).toBe(4);
      expect(opts).not.toContain(find('ぢ'));
    }
  });
});

describe('pickNext', () => {
  it('직전 글자 연속 출제 안 함', () => {
    const pool = [find('あ'), find('い')];
    for (let i = 0; i < 50; i++) expect(pickNext(pool, {}, 'kana:あ').front).toBe('い');
  });
  it('틀린 글자가 더 자주 나온다', () => {
    const pool = [find('あ'), find('い')];
    const stats = { あ: { c: 0, w: 3 }, い: { c: 5, w: 0 } };
    let a = 0;
    for (let i = 0; i < 1000; i++) if (pickNext(pool, stats).front === 'あ') a++;
    expect(a).toBeGreaterThan(900);
  });
});
