# N4 행군

JLPT N4 오프라인 학습 PWA. 명세는 [HANDOFF.md](HANDOFF.md).

```bash
npm install
npm run dev      # 개발 서버
npm test         # 단위 테스트 + 데이터 수량 검증(어휘 1,500 / 한자 300 / 문법 200)
npm run build    # dist/ 정적 빌드
```

## 데이터

- 원본(직접 작성): `scripts/src/` — 어휘 `vocab-n5.txt`·`vocab-n4.txt`, 한자 `kanji.txt`, 문법 `grammar.txt`, 독해 `reading.txt`
- 빌드: JMdict_e.gz와 kanjidic2.xml.gz를 [EDRDG](https://www.edrdg.org/)에서 받아 한 폴더에 두고
  `node scripts/build-data.mjs <그 폴더>` → `src/data/*.json`. 모든 어휘 읽기는 JMdict, 한자 음훈은 KANJIDIC2와 대조하고, 어긋나면 실패합니다.
- 획순: 같은 폴더의 `kanjivg/`에 KanjiVG SVG(`<코드포인트 5자리>.svg`)를 두면 `strokes.json`을 만듭니다.
  예: `curl -o kanjivg/098df.svg https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/098df.svg` (KanjiVG, CC BY-SA 3.0)
- 단어 이모지: `scripts/src/emoji.txt`
- 가나: `node scripts/gen-kana.mjs`
- 라이선스: JMdict·KANJIDIC2 파생 데이터는 CC BY-SA 4.0. 한국어 뜻·문법 설명·예문·지문·퀴즈는 새로 작성.

## 배포

`main`에 push하면 GitHub Pages로 배포됩니다 (레포 Settings → Pages → Source를 "GitHub Actions"로 한 번 설정).
