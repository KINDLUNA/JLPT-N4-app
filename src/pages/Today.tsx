import { useEffect, useState } from 'react';
import { loadSrsItems } from '../lib/content';
import { today } from '../lib/date';
import { buildQueue } from '../lib/srs';
import { getDays, getKV, getReviews, setKV } from '../lib/db';
import { dDay, expected, KINDS, SEC_PER_NEW, SEC_PER_REVIEW, stageOf, START, STAGES, streak, todayPlan, type SrsKind } from '../lib/plan';
import type { DayLog } from '../lib/types';

const KIND_KO: Record<SrsKind, string> = { vocab: '어휘', kanji: '한자', grammar: '문법' };

type Plan = ReturnType<typeof todayPlan>;

export default function Today() {
  const date = today();
  const [plan, setPlan] = useState<Plan & { newTotal: number }>();
  const [days, setDays] = useState<DayLog[]>([]);
  const [checks, setChecks] = useState<string[]>([]);
  const checksKey = `checks:${date}`;

  useEffect(() => {
    Promise.all([getReviews(), loadSrsItems()]).then(([rv, items]) => {
      const p = todayPlan(rv.values(), date);
      // 실제 남은 콘텐츠 수로 제한된 신규 수 = 복습 화면 큐에서 밀린 복습을 뺀 수
      setPlan({ ...p, newTotal: buildQueue(items, rv, date, p.newLeft).length - p.due });
    });
    getDays().then(setDays);
    getKV<string[]>(checksKey, []).then(setChecks);
  }, [date, checksKey]);

  if (!plan) return null;
  const stage = stageOf(date);
  const { newTotal } = plan;
  const minutes = Math.ceil((plan.due * SEC_PER_REVIEW + newTotal * SEC_PER_NEW) / 60);

  const toggle = (id: string) => {
    const next = checks.includes(id) ? checks.filter((c) => c !== id) : [...checks, id];
    setChecks(next);
    setKV(checksKey, next);
  };

  // 하루 루틴 (§3). auto=true면 데이터로 완료 판정, 아니면 직접 체크
  const tasks =
    stage.n === 1
      ? [
          { id: 'kana-read', label: '가나 드릴: 글자 → 발음', href: '#/kana' },
          { id: 'kana-pick', label: '가나 드릴: 발음 → 글자', href: '#/kana' },
          { id: 'kana-rules', label: '촉음·장음 예시 듣기 (가나 → 표)', href: '#/kana' },
        ]
      : [
          { id: 'srs', label: `SRS 복습 ${plan.due}장`, href: '#/review', auto: plan.due === 0 },
          { id: 'new', label: `신규 카드 ${newTotal}장`, href: '#/review', auto: newTotal === 0 },
          { id: 'quiz', label: stage.n === 4 ? '모의 문제·청해' : '미니 퀴즈 or 청해', href: '#/quiz' },
        ];
  const isDone = (t: (typeof tasks)[number]) => ('auto' in t ? t.auto : checks.includes(t.id));
  const nextTask = tasks.find((t) => !isDone(t));

  return (
    <>
      <section className="card">
        <div className="row">
          <span className="big">D-{Math.max(0, dDay(date))}</span>
          <span className="muted small">4/10 실력 완성까지</span>
        </div>
        <p>
          <b>{stage.n}단계 · {stage.name}</b> <span className="muted small">{stage.start.slice(5)} ~ {stage.end.slice(5)}</span>
        </p>
        <p className="muted small">{stage.goal}</p>
        {date < START && <p className="small">학습은 {START.slice(5).replace('-', '/')}(월)에 시작합니다. 미리 가나 표를 둘러보세요.</p>}
      </section>

      {nextTask ? (
        <a className="btn primary wide tall" href={nextTask.href}>▶ 다음: {nextTask.label}</a>
      ) : (
        <p className="card center">오늘 할 일을 모두 마쳤습니다 👏</p>
      )}

      {plan.backlog && <p className="card warn">복습이 100장 넘게 밀려 있어 오늘은 신규 없이 복습만 합니다.</p>}
      {plan.behind && <p className="card warn">계획보다 뒤처져 있습니다. 하루 상한까지 학습해도 이번 단계 목표를 다 채우기 어려울 수 있어요.</p>}

      <section className="card">
        <h2 className="h2">오늘 할 일</h2>
        <ul className="checklist">
          {tasks.map((t) => (
            <li key={t.id}>
              {'auto' in t ? (
                <span className="check" aria-label={t.auto ? '완료' : '미완료'}>{t.auto ? '✅' : '⬜'}</span>
              ) : (
                <button className="check" onClick={() => toggle(t.id)} aria-pressed={checks.includes(t.id)} aria-label="완료 표시">
                  {checks.includes(t.id) ? '✅' : '⬜'}
                </button>
              )}
              <a href={t.href} className={isDone(t) ? 'done' : ''}>{t.label}</a>
            </li>
          ))}
        </ul>
        <p className="muted small">
          {stage.n === 1 ? '오늘 학습' : `예상 ${minutes}분 · 오늘 학습`} {Math.round(days.find((d) => d.date === date)?.minutes ?? 0)}분 · 🔥 연속 {streak(days, date)}일
        </p>
      </section>

      {stage.n > 1 && (
        <section className="card">
          <h2 className="h2">계획 대비 진척</h2>
          {KINDS.map((k) => {
            const goal = STAGES[3].target[k];
            const exp = expected(k, date);
            return (
              <div key={k} className="prog">
                <div className="row small">
                  <span>{KIND_KO[k]}</span>
                  <span className={plan.learned[k] < exp ? 'bad' : 'good'}>
                    {plan.learned[k]} / 계획 {exp} <span className="muted">(목표 {goal})</span>
                  </span>
                </div>
                <div className="bar">
                  <div style={{ width: `${(100 * Math.min(plan.learned[k], goal)) / goal}%` }} />
                  <i style={{ left: `${(100 * exp) / goal}%` }} />
                </div>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
