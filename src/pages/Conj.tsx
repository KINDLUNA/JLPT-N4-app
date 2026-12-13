import { useEffect, useState } from 'react';
import Confetti from '../components/Confetti';
import { ADJ_FORMS, conjQuestion, FORM_KO, kindOf, VERB_FORMS_N4, VERB_FORMS_N5, type ConjQuestion, type Form } from '../lib/conj';
import { loadSrsItems } from '../lib/content';
import { today } from '../lib/date';
import { getReviews, logActivity } from '../lib/db';
import { shuffle } from '../lib/kana';
import { stageOf } from '../lib/plan';
import { speak, useJaVoice } from '../lib/tts';
import type { Item } from '../lib/types';

const SESSION = 10;
const MIN_LEARNED = 10;
const SETS = [
  { id: 'n5', name: '동사 기본', sub: 'ます·て·た·ない', forms: VERB_FORMS_N5 },
  { id: 'n4', name: '동사 N4', sub: '가능·의지·ば', forms: VERB_FORMS_N4 },
  { id: 'adj', name: '형용사', sub: 'い·な형용사', forms: ADJ_FORMS },
];

function makeSession(words: Item[], forms: Form[]): ConjQuestion[] {
  const out: ConjQuestion[] = [];
  for (let tries = 0; out.length < SESSION && tries < 200; tries++) {
    const w = words[Math.floor(Math.random() * words.length)];
    const f = forms[Math.floor(Math.random() * forms.length)];
    const q = conjQuestion(w, f);
    if (q && !out.some((x) => x.item === w && x.form === f)) out.push(q);
  }
  return shuffle(out);
}

export default function Conj() {
  const voice = useJaVoice();
  const [pool, setPool] = useState<{ words: Item[]; learned: boolean }>();
  const [sets, setSets] = useState(() => (stageOf(today()).n >= 3 ? ['n5', 'n4', 'adj'] : ['n5', 'adj']));
  const [qs, setQs] = useState<ConjQuestion[]>();
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string>();

  useEffect(() => {
    Promise.all([getReviews(), loadSrsItems()]).then(([rv, items]) => {
      const usable = items.filter((i) => kindOf(i));
      const learned = usable.filter((i) => rv.has(i.id));
      // 배운 동사·형용사가 적으면 N5 전체로 미리 연습
      setPool(learned.length >= MIN_LEARNED ? { words: learned, learned: true } : { words: usable.filter((i) => i.level === 'N5'), learned: false });
    });
  }, []);

  if (!pool) return null;
  const forms = SETS.filter((s) => sets.includes(s.id)).flatMap((s) => s.forms);
  const start = () => {
    setQs(makeSession(pool.words, forms));
    setN(0);
    setScore(0);
    setPicked(undefined);
  };

  if (!qs)
    return (
      <div className="stagger">
        <section className="card">
          <h2 className="h2">활용 드릴</h2>
          <p className="muted small">단어를 보고 알맞은 활용형을 고르세요. 오답은 실제로 많이 하는 실수(帰ます, 綺麗くない 등)로 나와요.</p>
          <p className="small">{pool.learned ? `배운 동사·형용사 ${pool.words.length}개에서 출제` : `아직 배운 동사·형용사가 적어 N5 전체(${pool.words.length}개)로 미리 연습해요`}</p>
        </section>
        <div className="chips">
          {SETS.map((s) => (
            <button key={s.id} className={sets.includes(s.id) ? 'on' : ''} aria-pressed={sets.includes(s.id)} onClick={() => setSets((x) => (x.includes(s.id) ? (x.length > 1 ? x.filter((y) => y !== s.id) : x) : [...x, s.id]))}>
              {s.name} <span className="small">{s.sub}</span>
            </button>
          ))}
        </div>
        <button className="primary wide tall pulse" onClick={start}>시작 ({SESSION}문항)</button>
      </div>
    );

  const q = qs[n];
  if (!q)
    return (
      <section className="card center pop-in">
        {score >= qs.length * 0.8 && <Confetti />}
        <p className="big">{score} / {qs.length}</p>
        <p>{score === qs.length ? '완벽해요! 🏆' : '틀린 활용은 다시 나왔어요. 규칙 설명을 한 번 더 읽어 보세요 📚'}</p>
        <button className="primary wide" onClick={start}>한 번 더</button>
        <button className="wide" onClick={() => setQs(undefined)}>범위 바꾸기</button>
      </section>
    );

  const next = () => {
    setPicked(undefined);
    setN((x) => x + 1);
  };
  const answer = (o: string) => {
    if (picked) return;
    const ok = o === q.answer;
    setPicked(o);
    logActivity(today());
    speak(q.answerReading ?? q.answer);
    if (ok) setScore((s) => s + 1);
    else setQs((list) => [...(list ?? []), conjQuestion(q.item, q.form)!]); // 틀린 문제는 끝에 한 번 더
  };
  const ok = picked === q.answer;

  return (
    <section className="card">
      <p className="muted small">{n + 1} / {qs.length} · 정답 {score}</p>
      <div className="qbar"><div style={{ width: `${(100 * n) / qs.length}%` }} /></div>
      <div key={n} className={`prompt conj slide-in ${picked ? (ok ? 'pop' : 'shake') : ''}`}>
        <span className="ja conj-word">{q.item.front}</span>
        {q.item.reading && <span className="muted small ja">{q.item.reading}</span>}
        <span className="badge">→ {FORM_KO[q.form]}</span>
      </div>
      <div className="opts">
        {q.options.map((o) => (
          <button key={o} className={`opt ja ${picked ? (o === q.answer ? 'good pop' : o === picked ? 'bad' : '') : ''}`} onClick={() => answer(o)}>
            {o}
          </button>
        ))}
      </div>
      {picked && (
        <div className="fade-in-block">
          <p className={ok ? 'good' : 'bad'}>
            {ok ? '정답! 🎉' : `정답: ${q.answer}`}
            {q.answerReading && <span className="muted ja"> ({q.answerReading})</span>}
            {voice && <button className="icon" onClick={() => speak(q.answerReading ?? q.answer)} aria-label="발음 듣기">🔊</button>}
          </p>
          <p className="small">💡 {q.rule}</p>
          <button className="primary wide" onClick={next}>{n + 1 < qs.length ? '다음' : '결과 보기'}</button>
        </div>
      )}
    </section>
  );
}
