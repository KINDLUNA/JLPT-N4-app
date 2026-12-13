import { expected, KINDS, STAGES, type SrsKind } from '../lib/plan';

const KIND_KO: Record<SrsKind, string> = { vocab: '어휘', kanji: '한자', grammar: '문법' };

/** 어휘·한자·문법 학습 수 막대 (빨간 눈금 = 오늘까지 계획) */
export default function PlanBars({ learned, date }: { learned: Record<SrsKind, number>; date: string }) {
  return (
    <>
      {KINDS.map((k) => {
        const goal = STAGES[3].target[k];
        const exp = expected(k, date);
        return (
          <div key={k} className="prog">
            <div className="row small">
              <span>{KIND_KO[k]}</span>
              <span className={learned[k] < exp ? 'bad' : 'good'}>
                {learned[k]} / 계획 {exp} <span className="muted">(목표 {goal})</span>
              </span>
            </div>
            <div className="bar">
              <div style={{ width: `${(100 * Math.min(learned[k], goal)) / goal}%` }} />
              <i style={{ left: `${(100 * exp) / goal}%` }} />
            </div>
          </div>
        );
      })}
    </>
  );
}
