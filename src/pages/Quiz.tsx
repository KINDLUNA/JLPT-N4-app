import { useEffect, useState } from 'react';
import Confetti from '../components/Confetti';
import { loadReading, loadSrsItems } from '../lib/content';
import { today } from '../lib/date';
import { getReviews, saveQuizAnswer } from '../lib/db';
import { stageOf } from '../lib/plan';
import { buildQuiz, QTYPE_KO, type Question, type QuizPool } from '../lib/quiz';
import { speak, useJaVoice } from '../lib/tts';
import { useCountUp } from '../lib/useCountUp';
import { addBadgeFlag } from '../lib/badges';

export default function Quiz({ weekly = false }: { weekly?: boolean }) {
  const voice = useJaVoice();
  const [pool, setPool] = useState<QuizPool>();
  const [qs, setQs] = useState<Question[]>();

  useEffect(() => {
    Promise.all([getReviews(), loadSrsItems(), loadReading()]).then(([rv, items, passages]) => {
      const learned = items.filter((i) => rv.has(i.id));
      const stage = stageOf(today()).n;
      setPool({
        vocab: learned.filter((i) => i.kind === 'vocab'),
        grammar: learned.filter((i) => i.kind === 'grammar'),
        allGrammar: items.filter((i) => i.kind === 'grammar'),
        // 지문은 현재 단계까지, 그리고 문법을 조금이라도 배운 뒤부터
        passages: learned.some((i) => i.kind === 'grammar') ? passages.filter((p) => p.stage <= stage) : [],
        canListen: false,
      });
    });
  }, []);

  if (!pool) return null;
  const n = weekly ? 20 : 10;
  const start = () => setQs(buildQuiz({ ...pool, canListen: voice }, n));

  if (!qs)
    return (
      <div className="stagger">
        <section className="card center">
          <p className="big float">{weekly ? '📝' : '✏️'}</p>
          <h2 className="h2">{weekly ? '주간 테스트' : '미니 퀴즈'} · {n}문항</h2>
          <p className="muted small">학습한 카드 범위에서만 출제합니다. 틀린 카드는 오늘 복습에 다시 나옵니다.</p>
          <p className="small">어휘 {pool.vocab.length} · 문법 {pool.grammar.length} · 독해 지문 {pool.passages.length}</p>
        </section>
        {pool.vocab.length + pool.grammar.length < 8 ? (
          <p className="card">아직 학습한 범위가 적어요. <a href="#/review">복습 탭</a>에서 카드를 먼저 익혀 주세요.</p>
        ) : (
          <button className="primary wide tall pulse" onClick={start}>시작하기</button>
        )}
        {!weekly && (
          <a className="btn wide" href="#/weekly">주간 테스트(20문항) 보기</a>
        )}
        <a className="btn wide" href="#/conj">🔁 활용 드릴 (ます·て·ない형 등)</a>
        <a className="btn wide" href="#/mock">🎓 실전 모의고사</a>
      </div>
    );

  return <Session key={qs.map((q) => q.prompt).join()} qs={qs} weekly={weekly} onRestart={start} />;
}

function Session({ qs, weekly, onRestart }: { qs: Question[]; weekly: boolean; onRestart: () => void }) {
  const voice = useJaVoice();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [results, setResults] = useState<boolean[]>([]);
  const q = qs[i];

  useEffect(() => {
    if (q?.speak) speak(q.speak);
  }, [q]);

  if (!q) return <Result qs={qs} results={results} weekly={weekly} onRestart={onRestart} />;

  const answer = (o: string) => {
    if (picked) return;
    const ok = o === q.answer;
    setPicked(o);
    setResults((r) => [...r, ok]);
    saveQuizAnswer(today(), ok, q.tags, q.itemIds);
  };
  const combo = results.length - 1 - results.lastIndexOf(false);
  const ok = picked === q.answer;

  return (
    <>
      <div className="row small">
        <span className="badge">{QTYPE_KO[q.type]}</span>
        <span className="muted">
          {i + 1} / {qs.length}
          {combo >= 2 && <span key={combo} className="combo pop-in"> · 🔥{combo}연속</span>}
        </span>
      </div>
      <div className="qbar"><div style={{ width: `${(100 * i) / qs.length}%` }} /></div>
      <section key={i} className={`card slide-in ${picked ? (ok ? 'glow-good' : 'shake') : ''}`}>
        {q.passage && <p className="passage ja">{q.passage}</p>}
        {q.speak && voice && <button className="icon big-icon" onClick={() => speak(q.speak!)} aria-label="다시 듣기">🔊</button>}
        <p className={`qprompt ${q.type === 'reading' || q.type === 'listen' ? '' : 'ja'}`}>{q.prompt}</p>
        {q.hint && <p className="muted small">{q.hint}</p>}
        <div className="opts one">
          {q.options.map((o) => (
            <button key={o} className={`opt ${picked ? (o === q.answer ? 'good pop' : o === picked ? 'bad' : '') : ''} ${q.type === 'reading' || q.type === 'listen' ? '' : 'ja'}`} onClick={() => answer(o)}>
              {o}
            </button>
          ))}
        </div>
        {picked && (
          <div className="fade-in-block">
            <p className={ok ? 'good' : 'bad'}>{ok ? '정답! 🎉' : `오답 — 정답: ${q.answer}`}</p>
            {q.after && <p className="small ja">{q.after}</p>}
            <button className="primary wide" onClick={() => { setPicked(undefined); setI(i + 1); }}>
              {i + 1 < qs.length ? '다음' : '결과 보기'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function Result({ qs, results, weekly, onRestart }: { qs: Question[]; results: boolean[]; weekly: boolean; onRestart: () => void }) {
  const correct = results.filter(Boolean).length;
  const pct = Math.round((100 * correct) / qs.length);
  useEffect(() => {
    if (pct === 100 && qs.length >= 10) addBadgeFlag('perfect');
    if (weekly && pct >= 70 && qs.length >= 10) addBadgeFlag('weeklyPass');
  }, [pct, weekly, qs.length]);
  const shown = useCountUp(pct);
  const weak = [...new Set(qs.filter((_, i) => !results[i]).map((q) => QTYPE_KO[q.type]))];
  return (
    <div className="stagger">
      {pct >= 70 && <Confetti />}
      <section className="card center">
        <div className="ring pop-in" style={{ ['--p' as string]: `${shown}%` }}>
          <span>{shown}%</span>
        </div>
        <p className="big">{correct} / {qs.length}</p>
        <p>{pct >= 90 ? '완벽해요! 🏆' : pct >= 70 ? '합격선 돌파! 💪' : pct >= 50 ? '조금만 더! 🙂' : '복습하고 다시 도전해요 📚'}</p>
        {weak.length > 0 && <p className="muted small">약한 유형: {weak.join(', ')}</p>}
      </section>
      <button className="primary wide tall" onClick={onRestart}>한 번 더</button>
      <a className="btn wide" href="#/">오늘 화면으로</a>
    </div>
  );
}
