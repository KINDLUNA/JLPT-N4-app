import { useEffect, useRef, useState } from 'react';
import { exportBackup, importBackup, parseBackup } from '../lib/backup';
import { today } from '../lib/date';
import { setKV } from '../lib/db';
import { DEFAULT_SETTINGS, getSettings } from '../lib/settings';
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
    const url = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `n4-backup-${today()}.json` });
    a.click();
    URL.revokeObjectURL(url);
    setMsg({ ok: true, text: `백업 파일을 저장했습니다 (카드 ${b.reviews.length}장, 학습일 ${b.days.length}일).` });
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
