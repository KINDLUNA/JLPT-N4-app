// SM-2 변형. 평가: 0 다시 / 1 어려움 / 2 좋음 / 3 쉬움
import { addDays } from './date';
import type { CardKind, Item, Review } from './types';

export const INITIAL_EASE = 2.5;
export const MIN_EASE = 1.3;
export const EASE_DELTA = [-0.2, -0.15, 0, 0.15] as const; // 평가별 EF 변화
export const FIRST_INTERVALS = [0, 1, 1, 3] as const; // 첫 학습 후 간격(일)
export const SECOND_INTERVALS = [0, 2, 3, 6] as const; // 두 번째 성공 후 간격(일)
export const HARD_FACTOR = 1.2;
export const EASY_BONUS = 1.3;
export const MAX_INTERVAL = 180;

export type Grade = 0 | 1 | 2 | 3;
export const GRADE_LABELS = ['다시', '어려움', '좋음', '쉬움'] as const;

/** 카드를 평가해 새 Review를 만든다. prev가 없으면 새 카드. */
export function grade(itemId: string, prev: Review | undefined, g: Grade, today: string): Review {
  const r = prev ?? { itemId, ease: INITIAL_EASE, intervalDays: 0, due: today, reps: 0, lapses: 0, lastGrade: g, added: today };
  const ease = Math.max(MIN_EASE, r.ease + EASE_DELTA[g]);
  let interval: number;
  if (g === 0) interval = 0; // 오늘 다시
  else if (r.reps === 0) interval = FIRST_INTERVALS[g];
  else if (r.reps === 1) interval = SECOND_INTERVALS[g];
  else {
    const mult = g === 1 ? HARD_FACTOR : g === 2 ? ease : ease * EASY_BONUS;
    interval = Math.max(r.intervalDays + 1, Math.round(r.intervalDays * mult)); // 성공하면 최소 하루는 늘어남
  }
  interval = Math.min(MAX_INTERVAL, interval);
  return {
    itemId,
    ease,
    intervalDays: interval,
    due: addDays(today, interval),
    reps: g === 0 ? 0 : r.reps + 1,
    lapses: r.lapses + (g === 0 && prev && prev.reps > 0 ? 1 : 0),
    lastGrade: g,
    added: r.added,
  };
}

/**
 * 오늘 세션 순서: 밀린 복습(자주 틀린 카드 → 오래 밀린 카드 순, reviewLimit장까지) → 신규(단계·순서대로, 종류별 newLimit개)
 */
export function buildQueue(
  items: Item[],
  reviews: Map<string, Review>,
  today: string,
  newLimit: Partial<Record<CardKind, number>>,
  reviewLimit = Infinity,
): Item[] {
  const r = (i: Item) => reviews.get(i.id)!;
  const due = items
    .filter((i) => reviews.has(i.id) && r(i).due <= today)
    .sort((a, b) => r(b).lapses - r(a).lapses || r(a).due.localeCompare(r(b).due) || a.order - b.order)
    .slice(0, reviewLimit);
  const fresh = items
    .filter((i) => !reviews.has(i.id))
    .sort((a, b) => a.stage - b.stage || a.order - b.order);
  const left = { ...newLimit };
  const picked = fresh.filter((i) => {
    const n = left[i.kind] ?? 0;
    left[i.kind] = n - 1;
    return n > 0;
  });
  return [...due, ...picked];
}

/** 약점 점수: 틀린 횟수, 최근 평가(다시·어려움), 낮아진 EF. 0이면 약점 아님 */
export const weakness = (r: Review) => r.lapses * 2 + (r.lastGrade === 0 ? 2 : r.lastGrade === 1 ? 1 : 0) + Math.max(0, (INITIAL_EASE - r.ease) * 2);

/** 약점 집중 복습: 학습한 카드 중 약점 점수가 높은 순으로 n장 */
export function weakCards(items: Item[], reviews: Map<string, Review>, n: number): Item[] {
  return items
    .filter((i) => reviews.has(i.id) && weakness(reviews.get(i.id)!) > 0)
    .sort((a, b) => weakness(reviews.get(b.id)!) - weakness(reviews.get(a.id)!) || a.order - b.order)
    .slice(0, n);
}
