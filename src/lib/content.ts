import type { Item } from './types';

export interface Passage {
  id: string;
  level: 'N5' | 'N4';
  stage: 2 | 3;
  title: string;
  ja: string;
  ko: string;
  questions: { q: string; answer: string; wrong: string[] }[];
}

// 데이터는 별도 청크로 분리 → 첫 화면은 가볍게, 필요할 때 로드 (PWA가 미리 캐시하므로 오프라인에서도 동작)
let srs: Promise<Item[]> | undefined;
/** SRS 카드 대상(어휘·한자·문법). 가나는 가나 드릴에서 따로 다룸. */
export function loadSrsItems(): Promise<Item[]> {
  return (srs ??= Promise.all([
    import('../data/n5-vocab.json'),
    import('../data/n4-vocab.json'),
    import('../data/kanji.json'),
    import('../data/grammar.json'),
  ]).then((ms) => ms.flatMap((m) => m.default as Item[])));
}

export const loadReading = () => import('../data/reading.json').then((m) => m.default as Passage[]);

let strokes: Promise<Map<string, string[]>> | undefined;
/** 한자 획순 (KanjiVG SVG path, 획 순서대로) */
export const loadStrokes = () => (strokes ??= import('../data/strokes.json').then((m) => new Map(m.default as [string, string[]][])));
