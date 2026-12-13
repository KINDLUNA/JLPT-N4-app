import { isKoText, type Question } from '../lib/quiz';
import { speak, useJaVoice } from '../lib/tts';

/** 퀴즈·모의고사 공용 문제 본문: 지문, 다시 듣기, 문제, 힌트, 보기. optionClass로 보기 상태(정답·선택 등)를 표시 */
export default function QuestionView({ q, optionClass, onPick, header, selected }: { q: Question; optionClass: (o: string) => string; onPick: (o: string) => void; header?: string; selected?: string | null }) {
  const voice = useJaVoice();
  const ja = isKoText(q) ? '' : 'ja';
  return (
    <>
      {header && <p className="muted small">{header}</p>}
      {q.passage && <p className="passage ja">{q.passage}</p>}
      {q.speak && voice && <button className="icon big-icon" onClick={() => speak(q.speak!)} aria-label="다시 듣기">🔊</button>}
      <p className={`qprompt ${ja}`}>{q.prompt}</p>
      {q.hint && <p className="muted small">{q.hint}</p>}
      <div className="opts one">
        {q.options.map((o) => (
          <button key={o} className={`opt ${optionClass(o)} ${ja}`} onClick={() => onPick(o)} aria-pressed={selected === undefined ? undefined : selected === o}>
            {o}
          </button>
        ))}
      </div>
    </>
  );
}
