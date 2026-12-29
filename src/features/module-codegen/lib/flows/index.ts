/** 흐름형 모듈 — 3단계 화면이 아니라 여기서 직접 만드는 것. 모듈마다 파일 하나 */
import type { ModuleId, ModuleItem } from '../../model/types';
import type { PageEnv } from '../env';
import { cards } from './cards';
import { cart } from './cart';
import { chips } from './chips';
import { custom } from './custom';
import { faq } from './faq';
import { hero } from './hero';
import { alert, confirm } from './message';
import { phone } from './phone';
import { popup } from './popup';
import { profile } from './profile';
import { reviews } from './reviews';
import { summary } from './summary';
import { tabs } from './tabs';

export type Flow = (e: PageEnv, item: ModuleItem, width: number) => string[];
export const FLOWS: Partial<Record<ModuleId, Flow>> = { hero, cards, faq, popup, chips, reviews, profile, summary, tabs, phone, cart, alert, confirm, custom };
