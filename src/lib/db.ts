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
