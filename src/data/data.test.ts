// 데이터 수량·무결성 검증 (HANDOFF §7: 어휘 1,500 / 한자 300 / 문법 200)
import { describe, expect, it } from 'vitest';
import type { Item } from '../lib/types';
import n5 from './n5-vocab.json';
import n4 from './n4-vocab.json';
import kanji from './kanji.json';
import grammar from './grammar.json';
import reading from './reading.json';
import strokes from './strokes.json';

const all = [...n5, ...n4, ...kanji, ...grammar] as Item[];

describe('콘텐츠 수량', () => {
  it('목표치 이상', () => {
    expect(n5.length + n4.length).toBeGreaterThanOrEqual(1500);
    expect(kanji.length).toBeGreaterThanOrEqual(300);
    expect(grammar.length).toBeGreaterThanOrEqual(200);
  });
  it('단계별 목표(2단계 누적 어휘 700/한자 100/문법 80)를 채울 만큼 있음', () => {
    const s2 = (k: string) => all.filter((i) => i.kind === k && i.stage === 2).length;
    expect(s2('vocab')).toBeGreaterThanOrEqual(700);
    expect(s2('kanji')).toBeGreaterThanOrEqual(100);
    expect(s2('grammar')).toBeGreaterThanOrEqual(80);
  });
});

describe('무결성', () => {
  it('id 중복 없음, 필수 필드 있음', () => {
    expect(new Set(all.map((i) => i.id)).size).toBe(all.length);
    for (const i of all) {
      expect(i.front, i.id).toBeTruthy();
      expect(i.meaningKo, i.id).toBeTruthy();
    }
  });
  it('문법 예문: 빈칸 대상이 문장 안에 있음', () => {
    for (const g of grammar as Item[])
      for (const e of g.examples!) {
        expect(e.ja, g.id).toContain(e.target!);
        expect(e.chunks!.join(''), g.id).toBe(e.ja);
      }
  });
  it('한자마다 획순 데이터, 획수 = 태그의 획수', () => {
    const m = new Map(strokes as [string, string[]][]);
    for (const k of kanji as Item[]) expect(m.get(k.front)?.length, k.front).toBe(Number(k.tags![0].split('-')[1]));
  });
  it('독해: 질문마다 보기 4개', () => {
    for (const r of reading) for (const q of r.questions) expect(q.wrong.length).toBe(3);
  });
});
