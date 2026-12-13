import { useEffect, useState } from 'react';
import { loadStrokes } from '../lib/content';

const STEP = 0.5; // 한 획당 초

/** 한자 획순 애니메이션. 누르면 다시 그림 */
export default function StrokeOrder({ kanji }: { kanji: string }) {
  const [paths, setPaths] = useState<string[]>();
  const [run, setRun] = useState(0);
  useEffect(() => void loadStrokes().then((m) => setPaths(m.get(kanji))), [kanji]);
  if (!paths?.length) return null;
  return (
    <button className="strokes" onClick={() => setRun((r) => r + 1)} aria-label={`${kanji} 획순 다시 보기 (${paths.length}획)`}>
      <svg key={run} viewBox="0 0 109 109" aria-hidden="true">
        {paths.map((d, i) => (
          <path key={'g' + i} d={d} className="guide" />
        ))}
        {paths.map((d, i) => (
          <path key={i} d={d} pathLength={1} className="stroke" style={{ animationDelay: `${i * STEP}s` }} />
        ))}
      </svg>
      <span className="small muted">획순 {paths.length}획 · 눌러서 다시 보기</span>
    </button>
  );
}
