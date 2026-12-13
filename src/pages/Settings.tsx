import { useEffect, useRef, useState } from 'react';
import { exportBackup, importBackup, parseBackup } from '../lib/backup';
import { diffDays, today } from '../lib/date';
import { setKV } from '../lib/db';
import { expandRange, groupRanges } from '../lib/plan';
import { DEFAULT_SETTINGS, getReports, getRestDays, getSettings, setReports, setRestDays } from '../lib/settings';
import { loadSrsItems } from '../lib/content';
import type { Item } from '../lib/types';
import { useJaVoice } from '../lib/tts';

const MINUTES = [30, 45, 60, 75, 90, 120];

export default function Settings() {
  const voice = useJaVoice();
  const [s, setS] = useState(DEFAULT_SETTINGS);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => void getSettings().then(setS), []);

  const save = (next: typeof s) => {
    setS(next);
    setKV('settings', next);
  };

  const doExport = async () => {
    const b = await exportBackup();
    const file = new File([JSON.stringify(b)], `n4-backup-${today()}.json`, { type: 'application/json' });
    const done = `백업 파일을 저장했습니다 (카드 ${b.reviews.length}장, 학습일 ${b.days.length}일).`;
    // 휴대폰은 공유 창(파일에 저장 등)이 다운로드보다 확실함. 못 쓰면 다운로드
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return setMsg({ ok: true, text: done });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // 사용자가 공유 창을 닫음
      }
    }
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000); // 바로 지우면 일부 브라우저(iOS)에서 다운로드가 취소됨
    setMsg({ ok: true, text: done });
  };

  const doImport = async (f: File) => {
    try {
      const b = parseBackup(await f.text());
      if (!confirm(`지금 기기의 학습 기록을 지우고 백업(${b.exportedAt.slice(0, 10)}, 카드 ${b.reviews.length}장)으로 바꿀까요?`)) return;
      await importBackup(b);
      setMsg({ ok: true, text: '복원했습니다. 다시 불러옵니다…' });
      setTimeout(() => location.reload(), 800);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      if (file.current) file.current.value = '';
    }
  };

  return (
    <div className="stagger">
      <section className="card">
        <h2 className="h2">하루 목표 시간</h2>
        <div className="chips">
          {MINUTES.map((m) => (
            <button key={m} className={s.dailyMinutes === m ? 'on' : ''} onClick={() => save({ ...s, dailyMinutes: m })} aria-pressed={s.dailyMinutes === m}>
              {m}분
            </button>
          ))}
        </div>
        <p className="muted small">평일 60~90분 + 주말 2시간이 계획의 전제입니다.</p>
      </section>

      <RestDays />

      <Reports />

      <section className="card">
        <h2 className="h2">백업</h2>
        <p className="muted small">학습 기록은 이 기기에만 저장됩니다. 기기를 바꾸거나 초기화하기 전에 백업 파일을 저장해 두세요.</p>
        <div className="btn-row">
          <button className="primary" onClick={doExport}>내보내기</button>
          <button onClick={() => file.current?.click()}>가져오기</button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
        {msg && <p className={`small pop-in ${msg.ok ? 'good' : 'bad'}`} role="status">{msg.text}</p>}
      </section>

      <section className="card">
        <h2 className="h2">발음 재생</h2>
        <p className="small">{voice ? '✅ 일본어 음성을 사용할 수 있습니다.' : '⚠️ 이 기기에 일본어 음성이 없습니다. 휴대폰 설정 → 언어/음성(TTS)에서 일본어 음성을 추가하면 발음·청해 기능이 켜집니다.'}</p>
      </section>

      <section className="card credits">
        <h2 className="h2">출처 · 라이선스</h2>
        <p className="small">
          어휘 읽기·품사는 <b>JMdict</b>, 한자 음훈은 <b>KANJIDIC2</b>로 검증·보완했습니다. 두 사전은 Electronic Dictionary Research and Development Group(EDRDG)의 자료이며{' '}
          <b>CC BY-SA 4.0</b> 라이선스를 따릅니다. 이를 바탕으로 만든 어휘·한자 데이터도 같은 라이선스(CC BY-SA 4.0)로 배포됩니다.
        </p>
        <p className="small">
          한자 획순은 Ulrich Apel의 <b>KanjiVG</b>(<b>CC BY-SA 3.0</b>)를 사용했습니다. 단어 그림은 기기에 내장된 이모지입니다.
        </p>
        <p className="small">한국어 뜻, 한자 훈음, 문법 설명·예문, 독해 지문, 퀴즈 문항은 이 앱을 위해 새로 작성했습니다. 교재·기출문제의 문장은 사용하지 않았습니다.</p>
        <p className="small">JLPT 레벨 구분은 공식 목록이 없어 일반적인 학습 범위를 참고한 추정입니다.</p>
        <p className="muted small">계정·서버·분석 도구가 없으며, 어떤 데이터도 외부로 전송하지 않습니다.</p>
      </section>
    </div>
  );
}

const MAX_REST_SPAN = 60;
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const fmt = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${m}/${d}(${DOW[new Date(y, m - 1, d).getDay()]})`;
};

/** 쉬는 날: 연속 기록이 끊기지 않고, 신규 할당량은 남은 학습일로 다시 나눔 */
function RestDays() {
  const [rest, setRest] = useState<Set<string>>(new Set());
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => void getRestDays().then(setRest), []);

  const save = (next: Set<string>) => {
    setRest(next);
    setRestDays(next);
  };
  const add = () => {
    const end = to || from;
    if (!from) return setErr('시작 날짜를 고르세요.');
    if (end < from) return setErr('끝 날짜가 시작보다 빠릅니다.');
    if (diffDays(from, end) >= MAX_REST_SPAN) return setErr(`한 번에 ${MAX_REST_SPAN}일까지 추가할 수 있어요.`);
    save(new Set([...rest, ...expandRange(from, end)]));
    setFrom('');
    setTo('');
    setErr('');
  };
  const remove = ([a, b]: [string, string]) => {
    const drop = new Set(expandRange(a, b));
    save(new Set([...rest].filter((d) => !drop.has(d))));
  };
  // 지난 쉬는 날은 연속 기록 계산에 쓰이므로 지우지 않고, 목록에는 앞으로의 것만
  const upcoming = groupRanges([...rest]).filter(([, b]) => b >= today());

  return (
    <section className="card">
      <h2 className="h2">쉬는 날</h2>
      <p className="muted small">훈련·근무 등으로 공부할 수 없는 날을 넣어 두면 연속 기록이 끊기지 않고, 신규 분량은 남은 날에 나눠서 배정돼요.</p>
      <div className="date-row">
        <label>
          <span className="small muted">시작</span>
          <input type="date" value={from} min={today()} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          <span className="small muted">끝 (하루면 비워 두기)</span>
          <input type="date" value={to} min={from || today()} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <button className="primary wide" onClick={add}>추가</button>
      {err && <p className="small bad" role="alert">{err}</p>}
      {upcoming.length > 0 && (
        <ul className="weak">
          {upcoming.map((r) => (
            <li key={r[0]} className="pop-in">
              <span>
                {r[0] === r[1] ? fmt(r[0]) : `${fmt(r[0])} ~ ${fmt(r[1])}`} <span className="muted small">{diffDays(r[0], r[1]) + 1}일</span>
              </span>
              <button className="icon" onClick={() => remove(r)} aria-label="삭제">✕</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** '이 카드 이상해요'로 표시한 카드: 목록을 복사해 개발자에게 전달 → 데이터 수정 */
function Reports() {
  const [list, setList] = useState<{ item: Item; date: string }[]>();
  const [msg, setMsg] = useState('');
  const load = () =>
    Promise.all([getReports(), loadSrsItems()]).then(([r, items]) =>
      setList(items.filter((i) => r[i.id]).map((item) => ({ item, date: r[item.id] }))),
    );
  useEffect(() => void load(), []);
  if (!list) return null;

  const save = (keep: typeof list) => {
    setList(keep);
    setReports(Object.fromEntries(keep.map((x) => [x.item.id, x.date])));
  };
  const text = ['N4 행군 — 이상한 카드 목록', ...list.map(({ item: i }) => `${i.id} | ${i.reading ?? ''} | ${i.meaningKo}`)].join('\n');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMsg(`${list.length}장을 복사했어요. 대화창에 붙여 넣어 보내 주세요.`);
    } catch {
      setMsg('복사가 막혀 있어요. 아래 목록을 길게 눌러 직접 복사해 주세요.');
    }
  };

  return (
    <section className="card">
      <h2 className="h2">이상한 카드 표시 {list.length ? `(${list.length})` : ''}</h2>
      {!list.length ? (
        <p className="muted small">복습 카드 뒷면의 ⚑ 버튼으로 뜻·예문이 어색한 카드를 표시하면 여기에 모여요.</p>
      ) : (
        <>
          <ul className="weak">
            {list.map((x) => (
              <li key={x.item.id}>
                <span>
                  <span className="ja">{x.item.front}</span> <span className="muted small">{x.item.meaningKo}</span>
                </span>
                <button className="icon" aria-label="표시 해제" onClick={() => save(list.filter((y) => y !== x))}>✕</button>
              </li>
            ))}
          </ul>
          <div className="btn-row">
            <button className="primary" onClick={copy}>목록 복사</button>
            <button onClick={() => confirm('표시를 모두 지울까요?') && save([])}>모두 지우기</button>
          </div>
          {msg && <p className="small pop-in" role="status">{msg}</p>}
          {msg.startsWith('복사가 막혀') && <textarea className="copy-box" readOnly value={text} onFocus={(e) => e.target.select()} />}
        </>
      )}
    </section>
  );
}
