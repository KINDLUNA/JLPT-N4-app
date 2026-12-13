import { useEffect, useState } from 'react';

const synth = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis;

// 오프라인에서도 되도록 기기 내장(localService) 일본어 음성을 우선
function jaVoice() {
  const ja = synth?.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja')) ?? [];
  return ja.find((v) => v.localService) ?? ja[0];
}

/** 일본어 음성이 있으면 true. 음성 목록은 비동기로 로드되므로 훅으로 구독. */
export function useJaVoice() {
  const [ok, setOk] = useState(() => !!jaVoice());
  useEffect(() => {
    if (!synth) return;
    const update = () => setOk(!!jaVoice());
    synth.addEventListener('voiceschanged', update);
    update();
    return () => synth.removeEventListener('voiceschanged', update);
  }, []);
  return ok;
}

export function speak(text: string) {
  const voice = jaVoice();
  if (!synth || !voice) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  u.voice = voice;
  u.rate = 0.85;
  synth.speak(u);
}
