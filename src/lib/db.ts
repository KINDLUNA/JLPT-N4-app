import { openDB, type DBSchema } from 'idb';
import type { DayLog, Review } from './types';

interface Schema extends DBSchema {
  reviews: { key: string; value: Review; indexes: { due: string } };
  days: { key: string; value: DayLog };
  kv: { key: string; value: unknown }; // 설정, 가나 통계 등 작은 값
}

let opened: ReturnType<typeof openDB<Schema>> | undefined;
/** 처음 쓸 때 연다 (import만으로는 IndexedDB를 건드리지 않음 → node 테스트 가능) */
export function db() {
  if (!opened) {
    // 브라우저가 저장소를 임의로 비우지 않도록 요청 (거부돼도 동작에는 지장 없음)
    navigator.storage?.persist?.().catch(() => {});
    opened = openDB<Schema>('n4-haenggun', 1, {
      upgrade(d) {
        d.createObjectStore('reviews', { keyPath: 'itemId' }).createIndex('due', 'due');
        d.createObjectStore('days', { keyPath: 'date' });
        d.createObjectStore('kv');
      },
    });
  }
  return opened;
}

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const v = await (await db()).get('kv', key);
  return v === undefined ? fallback : (v as T);
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await (await db()).put('kv', value, key);
}

export async function getReviews(): Promise<Map<string, Review>> {
  const all = await (await db()).getAll('reviews');
  return new Map(all.map((r) => [r.itemId, r]));
}

export async function getDay(date: string): Promise<DayLog> {
  return getDayIn((await db()).transaction('days').store, date);
}

export async function getDays(): Promise<DayLog[]> {
  return (await db()).getAll('days');
}

// 학습 시간: 답할 때마다 직전 답 이후 경과 시간을 더함(자리 비움 대비 최대 2분)
const MAX_GAP_MS = 120_000;
const FIRST_ANSWER_MS = 10_000;
let lastAnswerAt = 0;
function elapsedMinutes(): number {
  const now = Date.now();
  const ms = lastAnswerAt ? Math.min(now - lastAnswerAt, MAX_GAP_MS) : FIRST_ANSWER_MS;
  lastAnswerAt = now;
  return ms / 60000;
}

/** 가나 드릴 등 카드 외 학습 시간 기록 */
export async function logActivity(date: string): Promise<void> {
  const tx = (await db()).transaction('days', 'readwrite');
  const d = await getDayIn(tx.store, date);
  d.minutes += elapsedMinutes();
  await Promise.all([tx.store.put(d), tx.done]);
}

const getDayIn = async (store: { get(k: string): Promise<DayLog | undefined> }, date: string): Promise<DayLog> =>
  (await store.get(date)) ?? { date, minutes: 0, newCount: 0, reviewCount: 0, correctRate: 0 };

/** 카드 평가 1건을 즉시 저장(복습 기록 + 일일 로그를 한 트랜잭션으로) */
export async function saveGrade(r: Review, isNew: boolean, ok: boolean, date: string): Promise<void> {
  const tx = (await db()).transaction(['reviews', 'days'], 'readwrite');
  const d = await getDayIn(tx.objectStore('days'), date);
  d.minutes += elapsedMinutes();
  const n = d.newCount + d.reviewCount;
  d.correctRate = (d.correctRate * n + (ok ? 1 : 0)) / (n + 1);
  if (isNew) d.newCount++;
  else d.reviewCount++;
  await Promise.all([tx.objectStore('reviews').put(r), tx.objectStore('days').put(d), tx.done]);
}

export type TagStats = Record<string, { c: number; w: number }>;

/** 퀴즈 1문항 결과 저장: 일일 로그, 약점 태그 통계, 틀린 카드는 오늘 복습으로 당김 */
export async function saveQuizAnswer(date: string, ok: boolean, tags: string[], itemIds: string[]): Promise<void> {
  const tx = (await db()).transaction(['days', 'kv', 'reviews'], 'readwrite');
  const d = await getDayIn(tx.objectStore('days'), date);
  d.minutes += elapsedMinutes();
  d.quizTotal = (d.quizTotal ?? 0) + 1;
  d.quizCorrect = (d.quizCorrect ?? 0) + (ok ? 1 : 0);
  const kv = tx.objectStore('kv');
  const stats = ((await kv.get('quizStats')) as TagStats | undefined) ?? {};
  for (const t of tags) {
    const s = (stats[t] ??= { c: 0, w: 0 });
    if (ok) s.c++;
    else s.w++;
  }
  const writes: Promise<unknown>[] = [tx.objectStore('days').put(d), kv.put(stats, 'quizStats')];
  if (!ok)
    for (const id of itemIds) {
      const r = await tx.objectStore('reviews').get(id);
      if (r && r.due > date) writes.push(tx.objectStore('reviews').put({ ...r, due: date }));
    }
  await Promise.all([...writes, tx.done]);
}

/** 약점 복습에서 모른 카드: 복습 일정은 그대로 두고 오늘 정규 복습에 다시 나오게 당김 + 학습 시간 기록 */
export async function pullDue(itemId: string, date: string): Promise<void> {
  const tx = (await db()).transaction(['reviews', 'days'], 'readwrite');
  const [r, d] = await Promise.all([tx.objectStore('reviews').get(itemId), getDayIn(tx.objectStore('days'), date)]);
  d.minutes += elapsedMinutes();
  const writes: Promise<unknown>[] = [tx.objectStore('days').put(d)];
  if (r && r.due > date) writes.push(tx.objectStore('reviews').put({ ...r, due: date }));
  await Promise.all([...writes, tx.done]);
}
