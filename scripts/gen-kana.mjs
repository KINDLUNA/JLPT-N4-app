// 가나 데이터 생성: node scripts/gen-kana.mjs → src/data/kana.json
// 가타카나는 히라가나 코드포인트 + 0x60.
import { writeFileSync } from 'node:fs';

const basic = `あ a 아,い i 이,う u 우,え e 에,お o 오,か ka 카,き ki 키,く ku 쿠,け ke 케,こ ko 코,さ sa 사,し shi 시,す su 스,せ se 세,そ so 소,た ta 타,ち chi 치,つ tsu 츠,て te 테,と to 토,な na 나,に ni 니,ぬ nu 누,ね ne 네,の no 노,は ha 하,ひ hi 히,ふ fu 후,へ he 헤,ほ ho 호,ま ma 마,み mi 미,む mu 무,め me 메,も mo 모,や ya 야,ゆ yu 유,よ yo 요,ら ra 라,り ri 리,る ru 루,れ re 레,ろ ro 로,わ wa 와,を wo 오,ん n 응`;
const dakuon = `が ga 가,ぎ gi 기,ぐ gu 구,げ ge 게,ご go 고,ざ za 자,じ ji 지,ず zu 즈,ぜ ze 제,ぞ zo 조,だ da 다,ぢ ji 지,づ zu 즈,で de 데,ど do 도,ば ba 바,び bi 비,ぶ bu 부,べ be 베,ぼ bo 보,ぱ pa 파,ぴ pi 피,ぷ pu 푸,ぺ pe 페,ぽ po 포`;
const yoon = `きゃ kya 캬,きゅ kyu 큐,きょ kyo 쿄,しゃ sha 샤,しゅ shu 슈,しょ sho 쇼,ちゃ cha 챠,ちゅ chu 츄,ちょ cho 쵸,にゃ nya 냐,にゅ nyu 뉴,にょ nyo 뇨,ひゃ hya 햐,ひゅ hyu 휴,ひょ hyo 효,みゃ mya 먀,みゅ myu 뮤,みょ myo 묘,りゃ rya 랴,りゅ ryu 류,りょ ryo 료,ぎゃ gya 갸,ぎゅ gyu 규,ぎょ gyo 교,じゃ ja 쟈,じゅ ju 쥬,じょ jo 죠,びゃ bya 뱌,びゅ byu 뷰,びょ byo 뵤,ぴゃ pya 퍄,ぴゅ pyu 퓨,ぴょ pyo 표`;

const toKata = (s) => [...s].map((c) => String.fromCodePoint(c.codePointAt(0) + 0x60)).join('');

const items = [];
for (const script of ['hiragana', 'katakana']) {
  for (const [group, src] of Object.entries({ basic, dakuon, yoon })) {
    for (const row of src.split(',')) {
      const [hira, romaji, ko] = row.split(' ');
      const front = script === 'hiragana' ? hira : toKata(hira);
      items.push({ id: `kana:${front}`, kind: 'kana', level: 'N5', stage: 1, order: items.length, front, reading: romaji, meaningKo: ko, tags: [script, group] });
    }
  }
}
writeFileSync(new URL('../src/data/kana.json', import.meta.url), JSON.stringify(items, null, 1) + '\n');
console.log(`kana.json: ${items.length}개`);
