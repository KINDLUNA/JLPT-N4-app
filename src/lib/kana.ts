import type { Item } from './types';

export type Stat = { c: number; w: number }; // 정답 수, 오답 수
export type Stats = Record<string, Stat>;

export const label = (k: Item) => `${k.meaningKo} (${k.reading})`;

export const accuracy = (s?: Stat) => (s && s.c + s.w ? s.c / (s.c + s.w) : undefined);

/** 익힌 글자: 3번 이상 풀고 정답률 80% 이상 (한 번 맞힌 것만으로는 인정 안 함). 진도 화면·배지 공통 기준 */
export const mastered = (s?: Stat) => !!s && s.c + s.w >= 3 && s.c / (s.c + s.w) >= 0.8;

/** 출제 가중치: 처음 보는 글자 1, 틀릴수록 커지고 맞힐수록 작아짐(하한 0.1) */
export const weight = (s?: Stat) => Math.max(0.1, (2 * (s?.w ?? 0) + 1) / ((s?.c ?? 0) + 1));

/** 가중 랜덤으로 다음 글자 선택. 직전 글자는 연속 출제하지 않음. */
export function pickNext(pool: Item[], stats: Stats, prevId?: string, rand = Math.random): Item {
  const cand = pool.length > 1 ? pool.filter((k) => k.id !== prevId) : pool;
  const ws = cand.map((k) => weight(stats[k.front]));
  let r = rand() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cand.length; i++) if ((r -= ws[i]) < 0) return cand[i];
  return cand[cand.length - 1];
}

/** 정답 + 오답 n-1개. 발음이 같은 글자(じ/ぢ 등)는 오답에 넣지 않음. */
export function options(target: Item, pool: Item[], n = 4, rand = Math.random): Item[] {
  const seen = new Set([label(target)]);
  const out = [target];
  for (const k of shuffle(pool, rand)) {
    if (out.length >= n) break;
    if (seen.has(label(k))) continue;
    seen.add(label(k));
    out.push(k);
  }
  return shuffle(out, rand);
}

export function shuffle<T>(a: T[], rand = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
