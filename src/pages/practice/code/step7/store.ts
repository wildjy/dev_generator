import { configureStore } from '@reduxjs/toolkit';
import { phoneDraft } from './phoneDraftSlice';

/** 앱에 하나 — 이미 store 가 있으면 reducer 에 phoneDraft 한 줄만 더한다 */
export const store = configureStore({
  reducer: { phoneDraft: phoneDraft.reducer },
});
