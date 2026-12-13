import { openDB, type DBSchema } from 'idb';
import type { DayLog, Review } from './types';

interface Schema extends DBSchema {
  reviews: { key: string; value: Review; indexes: { due: string } };
  days: { key: string; value: DayLog };
  kv: { key: string; value: unknown }; // 설정, 가나 통계 등 작은 값
}

export const dbPromise = openDB<Schema>('n4-haenggun', 1, {
  upgrade(db) {
    db.createObjectStore('reviews', { keyPath: 'itemId' }).createIndex('due', 'due');
    db.createObjectStore('days', { keyPath: 'date' });
    db.createObjectStore('kv');
  },
});

// 브라우저가 저장소를 임의로 비우지 않도록 요청 (거부돼도 동작에는 지장 없음)
navigator.storage?.persist?.().catch(() => {});

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const v = await (await dbPromise).get('kv', key);
  return v === undefined ? fallback : (v as T);
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await (await dbPromise).put('kv', value, key);
}

export async function getReviews(): Promise<Map<string, Review>> {
  const all = await (await dbPromise).getAll('reviews');
  return new Map(all.map((r) => [r.itemId, r]));
}

export async function getDay(date: string): Promise<DayLog> {
  return (await (await dbPromise).get('days', date)) ?? { date, minutes: 0, newCount: 0, reviewCount: 0, correctRate: 0 };
}

/** 카드 평가 1건을 즉시 저장(복습 기록 + 일일 로그를 한 트랜잭션으로) */
export async function saveGrade(r: Review, isNew: boolean, ok: boolean, date: string): Promise<void> {
  const tx = (await dbPromise).transaction(['reviews', 'days'], 'readwrite');
  const d = (await tx.objectStore('days').get(date)) ?? { date, minutes: 0, newCount: 0, reviewCount: 0, correctRate: 0 };
  const n = d.newCount + d.reviewCount;
  d.correctRate = (d.correctRate * n + (ok ? 1 : 0)) / (n + 1);
  if (isNew) d.newCount++;
  else d.reviewCount++;
  await Promise.all([tx.objectStore('reviews').put(r), tx.objectStore('days').put(d), tx.done]);
}
