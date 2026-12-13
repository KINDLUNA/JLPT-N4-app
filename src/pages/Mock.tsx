import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import Confetti from '../components/Confetti';
import { addBadgeFlag } from '../lib/badges';
import { loadReading, loadSrsItems } from '../lib/content';
import { today } from '../lib/date';
import { getKV, logActivity, pullDue, setKV } from '../lib/db';
import { MOCKS, PASS_SECTION, PASS_TOTAL, score, SECTIONS, type Attempt, type Mock as MockDef, type MockResults } from '../lib/mock';
import { buildQuiz, QTYPE_KO, type Question } from '../lib/quiz';
import { speak, useJaVoice } from '../lib/tts';
import { useCountUp } from '../lib/useCountUp';

/** 진행 중인 시험 (앱을 닫아도 이어서 풀 수 있게 저장) */
interface Run {
  mockId: string;
  sections: Question[][];
  answers: (string | null)[][];
  sec: number;
  idx: number;
  left: number; // 현재 영역 남은 초
  phase: 'intro' | 'run';
}

const RUN_KEY = 'mockRun';
const fmtDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8))}`;

export default function Mock() {
  const voice = useJaVoice();
  const [results, setResults] = useState<MockResults>();
  const [run, setRun] = useState<Run | null>();
  const [done, setDone] = useState<{ run: Run; attempt: Attempt }>();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getKV<MockResults>('mocks', {}).then(setResults);
    getKV<Run | null>(RUN_KEY, null).then((r) => setRun(r && { ...r, phase: 'intro' })); // 다시 열면 멈춘 상태로
  }, []);

  const start = async (m: MockDef) => {
    setLoading(true);
    const [items, passages] = await Promise.all([loadSrsItems(), loadReading()]);
    const inLevel = items.filter((i) => m.levels.includes(i.level));
    const pool = {
      vocab: inLevel.filter((i) => i.kind === 'vocab'),
      grammar: inLevel.filter((i) => i.kind === 'grammar'),
      allGrammar: items.filter((i) => i.kind === 'grammar'),
      passages: passages.filter((p) => m.levels.includes(p.level)),
      canListen: voice,
    };
    const sections = SECTIONS.map((s) => buildQuiz(pool, s.n, Math.random, s.types));
    const r: Run = { mockId: m.id, sections, answers: sections.map((qs) => qs.map(() => null)), sec: 0, idx: 0, left: SECTIONS[0].minutes * 60, phase: 'intro' };
    setKV(RUN_KEY, r);
    setRun(r);
    setLoading(false);
  };

  const finish = async (r: Run) => {
    setRun(null); // 시험 화면을 먼저 내려서 타이머·자동 저장을 멈춤 (끝난 시험이 다시 저장되지 않게)
    const attempt = { ...score(r.sections, r.answers), date: today() };
    const next = { ...results, [r.mockId]: [...(results?.[r.mockId] ?? []), attempt] };
    await Promise.all([setKV('mocks', next), setKV(RUN_KEY, null)]);
    // 틀린 문제의 카드는 오늘 복습으로
    for (const [s, qs] of r.sections.entries()) for (const [i, q] of qs.entries()) if (r.answers[s][i] !== q.answer) for (const id of q.itemIds) await pullDue(id, today());
    if (attempt.pass) addBadgeFlag('mockPass');
    setResults(next);
    setDone({ run: r, attempt });
  };

  if (!results || run === undefined) return null;
  if (done) return <Result {...done} onClose={() => setDone(undefined)} />;
  const quit = () => {
    if (!confirm('이 시험을 그만둘까요? 지금까지 푼 내용은 저장되지 않아요.')) return;
    setRun(null); // 시험 화면을 먼저 내려 자동 저장을 멈춘 뒤 지움
    setKV(RUN_KEY, null);
  };

  if (run) return <Exam run={run} setRun={setRun} onFinish={finish} onQuit={quit} />;

  return (
    <div className="stagger">
      <section className="card">
        <h2 className="h2">실전 모의고사</h2>
        <p className="muted small">
          실제 N4 구성을 줄인 3영역 시험입니다 (문자·어휘 15분 · 문법·독해 25분 · 청해 10분). 추천일(일요일)에 풀어 보세요. 중간에 앱을 닫아도 남은 시간 그대로 이어서 풀 수 있어요.
        </p>
        <p className="small">합격 기준: 전체 {PASS_TOTAL * 100}% 이상, 각 영역 {PASS_SECTION * 100}% 이상 (앱 자체 기준)</p>
        {!voice && <p className="small bad">이 기기에 일본어 음성이 없어 청해 영역은 빠집니다.</p>}
      </section>
      {MOCKS.map((m) => {
        const tries = results[m.id] ?? [];
        const best = tries.reduce<Attempt | undefined>((a, t) => (!a || t.pct > a.pct ? t : a), undefined);
        const due = m.date <= today();
        return (
          <section key={m.id} className={`card mock-row ${due && !tries.length ? 'due' : ''}`}>
            <div>
              <b>{m.n}회 · {m.title}</b>
              <p className="small muted">추천일 {fmtDate(m.date)}(일) · {m.levels.join('+')} 범위</p>
              {best ? (
                <p className="small">
                  최고 {Math.round(best.pct * 100)}% {best.pass ? <span className="good">합격 🎓</span> : <span className="bad">불합격</span>} · {tries.length}회 응시
                </p>
              ) : (
                <p className="small">{due ? '📝 풀 차례예요' : '아직 추천일 전이에요 (미리 풀어도 돼요)'}</p>
              )}
            </div>
            <button className={due && !tries.length ? 'primary' : ''} disabled={loading} onClick={() => start(m)}>
              {tries.length ? '다시' : '시작'}
            </button>
          </section>
        );
      })}
    </div>
  );
}

function Exam({ run, setRun, onFinish, onQuit }: { run: Run; setRun: Dispatch<SetStateAction<Run | null | undefined>>; onFinish: (r: Run) => void; onQuit: () => void }) {
  const voice = useJaVoice();
  const sec = SECTIONS[run.sec];
  const qs = run.sections[run.sec];
  const q = qs[run.idx];

  // 항상 최신 상태 기준으로 갱신 (타이머와 답 고르기가 동시에 일어나도 서로 덮어쓰지 않게)
  const update = (f: (r: Run) => Run) => setRun((p) => (p ? f(p) : p));
  const nextSection = (r: Run) => {
    const n = r.sec + 1;
    if (n >= SECTIONS.length) return onFinish(r);
    update((p) => ({ ...p, sec: n, idx: 0, left: SECTIONS[n].minutes * 60, phase: 'intro' }));
  };

  useEffect(() => {
    if (run.phase !== 'run') return;
    const t = setInterval(() => update((p) => ({ ...p, left: p.left - 1 })), 1000);
    return () => clearInterval(t);
  }, [run.phase, run.sec]);
  useEffect(() => {
    if (run.phase === 'run' && run.left <= 0) nextSection(run);
  }, [run.left, run.phase]);
  // 저장: 답·문항·영역·멈춤이 바뀔 때, 그리고 5초마다 (앱을 닫아도 이어서)
  useEffect(() => void setKV(RUN_KEY, run), [run.answers, run.idx, run.sec, run.phase, Math.floor(run.left / 5)]);

  useEffect(() => {
    if (run.phase === 'run' && q?.speak) speak(q.speak);
  }, [run.phase, q]);

  // 이 영역에 문제가 없으면(청해 음성 없음 등) 건너뜀
  if (run.phase === 'intro')
    return (
      <section className="card center pop-in">
        <p className="small muted">{run.sec + 1} / {SECTIONS.length} 영역</p>
        <h2 className="h2">{sec.name}</h2>
        {qs.length ? (
          <>
            <p>{qs.length}문항 · {Math.ceil(run.left / 60)}분{run.left < sec.minutes * 60 && ' 남음'}</p>
            {run.sec === 2 && <p className="small muted">문장을 듣고 뜻을 고르세요. 🔊로 다시 들을 수 있어요.</p>}
            <button className="primary wide tall pulse" onClick={() => update((p) => ({ ...p, phase: 'run' }))}>
              {run.left < sec.minutes * 60 || run.idx > 0 ? '이어서 풀기' : '시작'}
            </button>
          </>
        ) : (
          <>
            <p className="muted">이 영역은 문제가 없어 건너뜁니다{run.sec === 2 && ' (일본어 음성 없음)'}.</p>
            <button className="primary wide" onClick={() => nextSection(run)}>다음</button>
          </>
        )}
        <a className="btn wide" href="#/">나중에 이어서 (시간 멈춤)</a>
        <button className="wide link" onClick={onQuit}>포기하기 (기록 안 남김)</button>
      </section>
    );

  const answer = (o: string) => {
    logActivity(today());
    const { sec: si, idx } = run;
    update((p) => ({ ...p, answers: p.answers.map((a, s) => (s === si ? a.map((x, i) => (i === idx ? o : x)) : a)) }));
    // 고른 문항에 아직 있을 때만 다음으로 (그사이 이전/다음을 눌렀으면 그대로)
    if (idx + 1 < qs.length) setTimeout(() => update((p) => (p.sec === si && p.idx === idx ? { ...p, idx: idx + 1 } : p)), 200);
  };
  const picked = run.answers[run.sec][run.idx];
  const answeredAll = run.answers[run.sec].every((a) => a !== null);
  const m = Math.floor(run.left / 60);
  const s = String(run.left % 60).padStart(2, '0');

  return (
    <>
      <div className="row small">
        <span className="badge">{sec.name}</span>
        <span className={run.left < 60 ? 'bad timer' : 'timer'}>⏱ {m}:{s}</span>
      </div>
      <div className="qbar"><div style={{ width: `${(100 * run.left) / (sec.minutes * 60)}%` }} /></div>
      <section key={`${run.sec}-${run.idx}`} className="card slide-in">
        <p className="muted small">{run.idx + 1} / {qs.length} · {QTYPE_KO[q.type]}</p>
        {q.passage && <p className="passage ja">{q.passage}</p>}
        {q.speak && voice && <button className="icon big-icon" onClick={() => speak(q.speak!)} aria-label="다시 듣기">🔊</button>}
        <p className={`qprompt ${q.type === 'reading' || q.type === 'listen' ? '' : 'ja'}`}>{q.prompt}</p>
        {q.hint && <p className="muted small">{q.hint}</p>}
        <div className="opts one">
          {q.options.map((o) => (
            <button key={o} className={`opt ${picked === o ? 'chosen' : ''} ${q.type === 'reading' || q.type === 'listen' ? '' : 'ja'}`} onClick={() => answer(o)} aria-pressed={picked === o}>
              {o}
            </button>
          ))}
        </div>
      </section>
      <div className="btn-row">
        <button disabled={run.idx === 0} onClick={() => update((p) => ({ ...p, idx: p.idx - 1 }))}>이전</button>
        {run.idx + 1 < qs.length ? (
          <button onClick={() => update((p) => ({ ...p, idx: p.idx + 1 }))}>다음</button>
        ) : (
          <button className="primary" onClick={() => (answeredAll || confirm('안 푼 문제가 있어요. 이 영역을 끝낼까요?')) && nextSection(run)}>
            영역 끝내기
          </button>
        )}
      </div>
      <button className="wide link" onClick={() => update((p) => ({ ...p, phase: 'intro' }))}>잠시 멈춤 (시간 멈춤)</button>
    </>
  );
}

function Result({ run, attempt, onClose }: { run: Run; attempt: Attempt; onClose: () => void }) {
  const pct = Math.round(attempt.pct * 100);
  const shown = useCountUp(pct);
  const wrong = run.sections.flatMap((qs, s) => qs.map((q, i) => ({ q, a: run.answers[s][i] })).filter((x) => x.a !== x.q.answer));
  return (
    <div className="stagger">
      {attempt.pass && <Confetti count={60} />}
      <section className="card center">
        <div className="ring pop-in" style={{ ['--p' as string]: `${shown}%` }}><span>{shown}%</span></div>
        <p className="big">{attempt.pass ? '합격 🎓' : '불합격'}</p>
        <p className="small muted">기준: 전체 {PASS_TOTAL * 100}% · 영역별 {PASS_SECTION * 100}% 이상</p>
      </section>
      <section className="card">
        {attempt.sections.map((x, i) => {
          const r = x.t ? x.c / x.t : 0;
          return (
            <div key={i} className="prog">
              <div className="row small">
                <span>{SECTIONS[i].name}</span>
                <span className={!x.t ? 'muted' : r < PASS_SECTION ? 'bad' : 'good'}>{x.t ? `${x.c}/${x.t} (${Math.round(r * 100)}%)` : '없음'}</span>
              </div>
              <div className="bar"><div style={{ width: `${r * 100}%` }} /></div>
            </div>
          );
        })}
      </section>
      {wrong.length > 0 && (
        <details className="card">
          <summary>틀린 문제 {wrong.length}개 보기 (관련 카드는 오늘 복습에 나와요)</summary>
          {wrong.map(({ q, a }, i) => (
            <div key={i} className="wrong-item">
              <p className="small muted">{QTYPE_KO[q.type]}</p>
              <p className={q.type === 'reading' || q.type === 'listen' ? '' : 'ja'}>{q.speak ?? q.prompt}</p>
              <p className="small"><span className="bad">내 답: {a ?? '(안 풂)'}</span> · <span className="good">정답: {q.answer}</span></p>
              {q.after && <p className="small muted ja">{q.after}</p>}
            </div>
          ))}
        </details>
      )}
      <button className="primary wide tall" onClick={onClose}>목록으로</button>
    </div>
  );
}
