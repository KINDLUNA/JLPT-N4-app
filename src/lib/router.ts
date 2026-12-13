import { useSyncExternalStore } from 'react';

// 해시 라우팅: 정적 호스팅(GitHub Pages)·오프라인에서 서버 설정 없이 동작
const subscribe = (cb: () => void) => {
  addEventListener('hashchange', cb);
  return () => removeEventListener('hashchange', cb);
};

export const useRoute = () => useSyncExternalStore(subscribe, () => location.hash.slice(1) || '/');
