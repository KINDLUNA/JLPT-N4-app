import { lazy, Suspense, type ComponentType } from 'react';
import { useRoute } from './lib/router';
import TabBar from './components/TabBar';
import BadgeCelebration from './components/BadgeCelebration';
import Today from './pages/Today';

// 첫 화면(오늘)만 바로 싣고 나머지는 필요할 때 로드 (PWA가 미리 캐시하므로 오프라인에서도 동작)
const Kana = lazy(() => import('./pages/Kana'));
const Review = lazy(() => import('./pages/Review'));
const Quiz = lazy(() => import('./pages/Quiz'));
const Progress = lazy(() => import('./pages/Progress'));
const Settings = lazy(() => import('./pages/Settings'));
const Mock = lazy(() => import('./pages/Mock'));
const Conj = lazy(() => import('./pages/Conj'));

/** 경로 → 화면, 제목, 하단 탭 */
const ROUTES: Record<string, { page: ComponentType; title: string; tab: string }> = {
  '/': { page: Today, title: '오늘', tab: '/' },
  '/kana': { page: Kana, title: '가나', tab: '/kana' },
  '/review': { page: Review, title: '복습', tab: '/review' },
  '/quick': { page: () => <Review quick />, title: '5분 복습', tab: '/review' },
  '/weak': { page: () => <Review weak />, title: '약점 복습', tab: '/review' },
  '/quiz': { page: Quiz, title: '퀴즈', tab: '/quiz' },
  '/weekly': { page: () => <Quiz weekly />, title: '주간 테스트', tab: '/quiz' },
  '/mock': { page: Mock, title: '실전 모의고사', tab: '/quiz' },
  '/conj': { page: Conj, title: '활용 드릴', tab: '/quiz' },
  '/progress': { page: Progress, title: '진도', tab: '/progress' },
  '/settings': { page: Settings, title: '설정', tab: '/settings' },
};

export default function App() {
  const route = useRoute();
  const r = ROUTES[route] ?? ROUTES['/'];
  return (
    <>
      <main key={route} className="page">
        <h1 className="page-title">{r.title}</h1>
        <Suspense fallback={null}>
          <r.page />
        </Suspense>
      </main>
      <TabBar active={r.tab} />
      <BadgeCelebration route={route} />
    </>
  );
}
