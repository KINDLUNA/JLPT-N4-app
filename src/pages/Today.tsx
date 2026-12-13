import { useEffect, useState } from 'react';
import { today } from '../lib/date';
import { getDays, getKV, setKV } from '../lib/db';
import { dDay, SEC_PER_NEW, SEC_PER_REVIEW, stageOf, START, streak } from '../lib/plan';
import { loadToday } from '../lib/session';
import { MOCKS, mockAdvice, type MockResults } from '../lib/mock';
import type { DayLog } from '../lib/types';
import Confetti from '../components/Confetti';
import PlanBars from '../components/PlanBars';
import { useCountUp } from '../lib/useCountUp';
import { DEFAULT_SETTINGS, getSettings } from '../lib/settings';

type Loaded = Awaited<ReturnType<typeof loadToday>>;

export default function Today() {
  const date = today();
  const [data, setData] = useState<Loaded>();
  const [days, setDays] = useState<DayLog[]>([]);
  const [checks, setChecks] = useState<string[]>([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [mocks, setMocks] = useState<MockResults>({});
  const checksKey = `checks:${date}`;
  const dday = useCountUp(Math.max(0, dDay(date)));

  useEffect(() => {
    loadToday(date).then(setData);
    getDays().then(setDays);
    getKV<string[]>(checksKey, []).then(setChecks);
    getSettings().then(setSettings);
    getKV<MockResults>('mocks', {}).then(setMocks);
  }, [date, checksKey]);

  if (!data) return null;
  const { plan, rest, reviewCount, newCount: newTotal } = data;
  const stage = stageOf(date);
  const minutes = Math.ceil((reviewCount * SEC_PER_REVIEW + newTotal * SEC_PER_NEW) / 60);
  const day = days.find((d) => d.date === date);
  const studied = Math.round(day?.minutes ?? 0);
  const sunday = new Date().getDay() === 0;
  const quizGoal = sunday ? 20 : 10;
  const advice = mockAdvice(date, mocks);
  const mockToday = MOCKS.find((m) => mocks[m.id]?.some((t) => t.date === date)); // 오늘 이미 푼 회차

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
          { id: 'kana-word', label: '가나 단어 읽기 (촉음·장음 포함)', href: '#/kana' },
        ]
      : [
          { id: 'srs', label: plan.recovery ? `SRS 복습 ${reviewCount}장 (밀린 ${plan.due}장 중)` : `SRS 복습 ${reviewCount}장`, href: '#/review', auto: reviewCount === 0 },
          { id: 'new', label: `신규 카드 ${newTotal}장`, href: '#/review', auto: newTotal === 0 },
          ...(stage.n === 2 ? [{ id: 'conj', label: '활용 드릴 10문항 (ます·て·ない형)', href: '#/conj' }] : []),
          advice?.status === 'due' || mockToday
            ? { id: 'quiz', label: `실전 모의고사 ${(advice?.mock ?? mockToday)!.n}회`, href: '#/mock', auto: !!mockToday }
            : sunday
            ? { id: 'quiz', label: '주간 테스트 20문항', href: '#/weekly', auto: (day?.quizTotal ?? 0) >= quizGoal }
            : { id: 'quiz', label: stage.n === 4 ? '모의 문제·청해 10문항' : '미니 퀴즈 10문항', href: '#/quiz', auto: (day?.quizTotal ?? 0) >= quizGoal },
        ];
  const isDone = (t: (typeof tasks)[number]) => ('auto' in t ? t.auto : checks.includes(t.id));
  const nextTask = tasks.find((t) => !isDone(t));

  return (
    <div className="stagger">
      <section className="card hero">
        <div className="row">
          <span className="big">D-{dday}</span>
          <span className="muted small">4/10 실력 완성까지</span>
        </div>
        <p>
          <b>{stage.n}단계 · {stage.name}</b> <span className="muted small">{stage.start.slice(5)} ~ {stage.end.slice(5)}</span>
        </p>
        <p className="muted small">{stage.goal}</p>
        {date < START && <p className="small">학습은 {START.slice(5).replace('-', '/')}(월)에 시작합니다. 미리 가나 표를 둘러보세요.</p>}
      </section>

      {nextTask ? (
        <a className="btn primary wide tall pulse" href={nextTask.href}>▶ 다음: {nextTask.label}</a>
      ) : (
        <p className="card center pop-in">
          <Confetti />
          오늘 할 일을 모두 마쳤습니다 👏
        </p>
      )}

      {nextTask && <a className="btn wide quick" href={stage.n === 1 ? '#/kana' : '#/quick'}>⚡ 시간 없으면 5분만</a>}

      {advice?.status === 'due' && (
        <a className="card info mock-advice pop-in" href="#/mock">
          📝 <b>실전 모의고사 {advice.mock.n}회 · {advice.mock.title}</b> — 풀 차례예요. 약 50분, 중간에 멈춰도 이어서 풀 수 있어요. ›
        </a>
      )}
      {advice?.status === 'soon' && (
        <p className="card info pop-in">
          📅 {advice.days}일 뒤({Number(advice.mock.date.slice(5, 7))}/{Number(advice.mock.date.slice(8))} 일요일) 실전 모의고사 {advice.mock.n}회 예정 — 50분 정도 비워 두세요.
        </p>
      )}
      {plan.restToday && (
        <p className="card info pop-in">😌 오늘은 쉬는 날로 정해 두었어요. 연속 기록은 끊기지 않아요. 여유가 생기면 5분만 해도 좋아요.</p>
      )}
      {plan.recovery && !plan.restToday && (
        <p className="card info pop-in">
          🌱 <b>복귀 모드</b> — 쉬는 동안 복습이 쌓였어요. 오늘은 자주 틀린 카드부터 {reviewCount}장, 신규는 조금만 할게요. 며칠이면 따라잡아요.
        </p>
      )}
      {plan.behind && !plan.recovery && <p className="card warn">계획보다 뒤처져 있습니다. 하루 상한까지 학습해도 이번 단계 목표를 다 채우기 어려울 수 있어요.</p>}

      <section className="card">
        <h2 className="h2">오늘 할 일</h2>
        <ul className="checklist">
          {tasks.map((t) => (
            <li key={t.id}>
              {'auto' in t ? (
                <span className={`check ${t.auto ? 'pop-in' : ''}`} aria-label={t.auto ? '완료' : '미완료'}>{t.auto ? '✅' : '⬜'}</span>
              ) : (
                <button className="check" onClick={() => toggle(t.id)} aria-pressed={checks.includes(t.id)} aria-label="완료 표시">
                  <span key={String(checks.includes(t.id))} className="pop-in">{checks.includes(t.id) ? '✅' : '⬜'}</span>
                </button>
              )}
              <a href={t.href} className={isDone(t) ? 'done' : ''}>{t.label}</a>
            </li>
          ))}
        </ul>
        <div className="row small">
          <span className="muted">{stage.n === 1 ? '' : `예상 ${minutes}분 · `}오늘 {studied} / 목표 {settings.dailyMinutes}분</span>
          <span><span className="flame">🔥</span> 연속 <b>{streak(days, date, rest)}</b>일</span>
        </div>
        <div className="bar thin"><div style={{ width: `${Math.min(100, (100 * studied) / settings.dailyMinutes)}%` }} /></div>
      </section>

      {stage.n > 1 && (
        <section className="card">
          <h2 className="h2">계획 대비 진척</h2>
          <PlanBars learned={plan.learned} date={date} />
        </section>
      )}
    </div>
  );
}
