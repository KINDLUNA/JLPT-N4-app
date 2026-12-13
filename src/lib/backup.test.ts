import { describe, expect, it } from 'vitest';
import { parseBackup } from './backup';

const ok = { app: 'n4-haenggun', version: 1, exportedAt: '', reviews: [{ itemId: 'vocab:水', due: '2027-01-01', added: '2026-12-28', ease: 2.5, intervalDays: 3, reps: 2, lapses: 0, lastGrade: 2 }], days: [{ date: '2026-12-28', minutes: 12, newCount: 1, reviewCount: 0, correctRate: 1 }], kv: [['settings', { dailyMinutes: 60 }]] };

describe('parseBackup', () => {
  it('정상 파일 통과', () => expect(parseBackup(JSON.stringify(ok)).reviews).toHaveLength(1));
  it('잘못된 파일은 이유와 함께 거부', () => {
    expect(() => parseBackup('not json')).toThrow('JSON');
    expect(() => parseBackup(JSON.stringify({ ...ok, app: 'other' }))).toThrow('백업 파일이 아닙니다');
    expect(() => parseBackup(JSON.stringify({ ...ok, version: 2 }))).toThrow('버전');
    expect(() => parseBackup(JSON.stringify({ ...ok, reviews: [{ itemId: 1 }] }))).toThrow('복습 기록');
    expect(() => parseBackup(JSON.stringify({ ...ok, days: [{ date: 'x' }] }))).toThrow('학습 기록');
    expect(() => parseBackup(JSON.stringify({ ...ok, kv: [['restDays', 'x']] }))).toThrow('설정');
    expect(() => parseBackup(JSON.stringify({ ...ok, kv: [['badges', [1]]] }))).toThrow('설정');
    expect(() => parseBackup(JSON.stringify({ ...ok, kv: [['checks:2027-01-01', [1]]] }))).toThrow('설정');
    expect(parseBackup(JSON.stringify({ ...ok, kv: [['mockRun', null], ['restDays', ['2027-01-01']]] })).kv).toHaveLength(2);
  });
});
