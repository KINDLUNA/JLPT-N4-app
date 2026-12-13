import n5vocab from '../data/n5-vocab.json';
import type { Item } from './types';

// shortcut: 정적 import라 전부 초기 번들에 포함. M5/M7에서 데이터가 커지면 단계별 dynamic import로 전환
/** SRS 카드 대상(어휘·한자·문법). 가나는 가나 드릴에서 따로 다룸. */
export const SRS_ITEMS = [...n5vocab] as Item[];
