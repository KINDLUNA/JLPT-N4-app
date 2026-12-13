// 퀴즈 문항 생성 (N4 형식 축소판). 모두 순수 함수 → 단위 테스트 가능
import type { Passage } from './content';
import { shuffle } from './kana';
import type { Example, Item } from './types';

export type QType = 'kanjiRead' | 'kanjiWrite' | 'context' | 'grammarBlank' | 'order' | 'reading' | 'listen';

export const QTYPE_KO: Record<QType, string> = {
  kanjiRead: '한자 읽기',
  kanjiWrite: '표기',
  context: '문맥 빈칸',
  grammarBlank: '문법 빈칸',
  order: '문장 배열',
  reading: '독해',
  listen: '청해',
};

/** 독해·청해는 문제·보기가 한국어 (일본어 글꼴을 쓰지 않음) */
export const isKoText = (q: Question) => q.type === 'reading' || q.type === 'listen';

export interface Question {
  type: QType;
  prompt: string; // 문제 본문 (일본어)
  hint?: string; // 한국어 해석 등 보조
  passage?: string; // 독해 지문
  speak?: string; // 청해: 읽어 줄 문장
  options: string[];
  answer: string;
  itemIds: string[]; // 관련 카드 (틀리면 복습으로 당김)
  tags: string[]; // 약점 집계용
  after?: string; // 답한 뒤 보여 줄 전체 문장·해석
}

type Rand = () => number;
const BLANK = '（　　）';
const hasKanji = (s: string) => /[一-龯]/.test(s);
const pick = <T,>(a: T[], rand: Rand) => a[Math.floor(rand() * a.length)];

/** 정답과 다른, 서로 겹치지 않는 오답 n개 (우선 후보 → 나머지 후보 순) */
function distract(answer: string, preferred: string[], rest: string[], n: number, rand: Rand): string[] {
  const out: string[] = [];
  for (const s of [...shuffle(preferred, rand), ...shuffle(rest, rand)]) {
    if (out.length >= n) break;
    if (s && s !== answer && !out.includes(s)) out.push(s);
  }
  return out;
}

const withOptions = (q: Omit<Question, 'options'>, wrong: string[], rand: Rand): Question | undefined =>
  wrong.length < 3 ? undefined : { ...q, options: shuffle([q.answer, ...wrong.slice(0, 3)], rand) };

export function kanjiRead(v: Item, vocab: Item[], rand: Rand): Question | undefined {
  if (!v.reading || !hasKanji(v.front)) return;
  const others = vocab.filter((x) => x.reading && x.id !== v.id);
  const similar = others.filter((x) => Math.abs(x.reading!.length - v.reading!.length) <= 1).map((x) => x.reading!);
  return withOptions(
    { type: 'kanjiRead', prompt: v.front, hint: '읽는 법은?', answer: v.reading, itemIds: [v.id], tags: ['한자 읽기', ...(v.tags ?? [])], after: `${v.front}（${v.reading}）${v.meaningKo}` },
    distract(v.reading, similar, [], 3, rand),
    rand,
  );
}

export function kanjiWrite(v: Item, vocab: Item[], rand: Rand): Question | undefined {
  if (!v.reading || !hasKanji(v.front)) return;
  const others = vocab.filter((x) => x.id !== v.id && hasKanji(x.front));
  const shareKanji = others.filter((x) => [...v.front].some((c) => hasKanji(c) && x.front.includes(c))).map((x) => x.front);
  const sameLen = others.filter((x) => x.front.length === v.front.length).map((x) => x.front);
  return withOptions(
    { type: 'kanjiWrite', prompt: v.reading, hint: `한자로 쓰면? (${v.meaningKo})`, answer: v.front, itemIds: [v.id], tags: ['표기', ...(v.tags ?? [])], after: `${v.front}（${v.reading}）${v.meaningKo}` },
    distract(v.front, shareKanji, sameLen, 3, rand),
    rand,
  );
}

/** 문맥 빈칸: 예문 속에 그대로 나오는 학습한 어휘를 비움. 오답은 같은 품사 */
export function context(ex: Example, sourceId: string, vocab: Item[], rand: Rand): Question | undefined {
  const hits = vocab.filter((v) => v.front.length >= 2 && ex.ja.includes(v.front));
  if (!hits.length) return;
  const v = pick(hits, rand);
  const samePos = vocab.filter((x) => x.tags?.[0] === v.tags?.[0] && !ex.ja.includes(x.front)).map((x) => x.front);
  return withOptions(
    { type: 'context', prompt: ex.ja.replace(v.front, BLANK), hint: ex.ko, answer: v.front, itemIds: [v.id, sourceId], tags: ['문맥 빈칸', ...(v.tags ?? [])], after: ex.ja },
    distract(v.front, samePos, [], 3, rand),
    rand,
  );
}

export function grammarBlank(g: Item, ex: Example, grammar: Item[], rand: Rand): Question | undefined {
  const t = ex.target!;
  const targets = grammar.flatMap((x) => (x.id === g.id ? [] : x.examples!.map((e) => e.target!))).filter((s) => !ex.ja.includes(s));
  const similar = targets.filter((s) => Math.abs(s.length - t.length) <= 2);
  return withOptions(
    { type: 'grammarBlank', prompt: ex.ja.replace(t, BLANK), hint: ex.ko, answer: t, itemIds: [g.id], tags: ['문법 빈칸', g.front], after: `${ex.ja}  — ${g.front}: ${g.meaningKo}` },
    distract(t, ex.distractors ?? [], similar, 3, rand),
    rand,
  );
}

/** 문장 배열(★): 연속된 4덩어리를 섞고, 세 번째 칸(★)에 올 덩어리를 고름 */
export function order(g: Item, ex: Example, rand: Rand): Question | undefined {
  const c = ex.chunks!;
  if (c.length < 4 || new Set(c).size !== c.length) return;
  // 끝 덩어리(。 포함)는 가능하면 문맥으로 남김
  const maxStart = c.length >= 5 ? c.length - 5 : 0;
  const start = Math.floor(rand() * (maxStart + 1));
  const win = c.slice(start, start + 4);
  const prompt = [...c.slice(0, start), '＿＿', '＿＿', '★', '＿＿', ...c.slice(start + 4)].join(' ');
  return { type: 'order', prompt, hint: ex.ko, options: shuffle(win, rand), answer: win[2], itemIds: [g.id], tags: ['문장 배열', g.front], after: ex.ja };
}

export function readingQ(p: Passage, i: number, rand: Rand): Question {
  const q = p.questions[i];
  return { type: 'reading', prompt: q.q, passage: p.ja, options: shuffle([q.answer, ...q.wrong], rand), answer: q.answer, itemIds: [], tags: ['독해'], after: p.ko };
}

/** 청해: 문장을 듣고 뜻 고르기 */
export function listen(ex: Example, sourceId: string, pool: Example[], rand: Rand): Question | undefined {
  return withOptions(
    { type: 'listen', prompt: '잘 듣고 알맞은 뜻을 고르세요', speak: ex.ja, answer: ex.ko, itemIds: [sourceId], tags: ['청해'], after: ex.ja },
    distract(ex.ko, [], pool.map((e) => e.ko), 3, rand),
    rand,
  );
}

export interface QuizPool {
  vocab: Item[]; // 학습한 어휘
  grammar: Item[]; // 학습한 문법
  allGrammar: Item[]; // 오답 후보용 전체 문법
  passages: Passage[]; // 현재 단계까지의 지문
  canListen: boolean;
}

/** 학습한 범위에서 n문항. 유형을 돌아가며 섞고, 만들 수 없는 유형은 건너뜀. types를 주면 그 유형만 */
export function buildQuiz(pool: QuizPool, n: number, rand: Rand = Math.random, types?: QType[]): Question[] {
  const examples = pool.grammar.flatMap((g) => g.examples!.map((ex) => ({ g, ex })));
  const kanjiVocab = pool.vocab.filter((v) => v.reading && hasKanji(v.front));
  const gens: (() => Question | undefined)[] = [];
  const add = (t: QType, f: () => Question | undefined) => (!types || types.includes(t)) && gens.push(f);
  if (kanjiVocab.length >= 4) {
    add('kanjiRead', () => kanjiRead(pick(kanjiVocab, rand), pool.vocab, rand));
    add('kanjiWrite', () => kanjiWrite(pick(kanjiVocab, rand), pool.vocab, rand));
  }
  if (examples.length && pool.vocab.length >= 4) add('context', () => { const { g, ex } = pick(examples, rand); return context(ex, g.id, pool.vocab, rand); });
  if (examples.length) {
    add('grammarBlank', () => { const { g, ex } = pick(examples, rand); return grammarBlank(g, ex, pool.allGrammar, rand); });
    add('order', () => { const { g, ex } = pick(examples, rand); return order(g, ex, rand); });
  }
  if (pool.canListen && examples.length >= 4) add('listen', () => { const { g, ex } = pick(examples, rand); return listen(ex, g.id, examples.map((e) => e.ex).filter((e) => e !== ex), rand); });
  const passageQs = pool.passages.flatMap((p) => p.questions.map((_, i) => () => readingQ(p, i, rand)));
  if (passageQs.length) add('reading', () => pick(passageQs, rand)());
  if (!gens.length) return [];

  // 한 유형이 세션을 독차지하지 않도록 유형당 상한. 문항이 모자라면 짧은 퀴즈가 됨
  const cap = gens.length > 1 ? Math.ceil(n / 3) : n;
  const out: Question[] = [];
  const seen = new Set<string>();
  const count: Partial<Record<QType, number>> = {};
  for (let tries = 0; out.length < n && tries < n * 20; tries++) {
    const q = gens[(out.length + tries) % gens.length]();
    if (!q || seen.has(q.type + q.prompt) || (count[q.type] ?? 0) >= cap) continue;
    seen.add(q.type + q.prompt);
    count[q.type] = (count[q.type] ?? 0) + 1;
    out.push(q);
  }
  return shuffle(out, rand);
}
