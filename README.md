# N4 행군

JLPT N4 오프라인 학습 PWA. 명세는 [HANDOFF.md](HANDOFF.md).

```bash
npm install
npm run dev      # 개발 서버
npm test         # 단위 테스트
npm run build    # dist/ 정적 빌드
```

- 데이터 재생성: `node scripts/gen-kana.mjs`
- 배포: `main`에 push하면 GitHub Pages로 배포 (레포 Settings → Pages → Source를 "GitHub Actions"로 한 번 설정)
