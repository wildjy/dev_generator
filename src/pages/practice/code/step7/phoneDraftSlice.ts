import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

const initialState = { phone: '' };

/** 적던 전화번호 — 인증번호는 넣지 않는다 (한 번 쓰고 버리는 값) */
export const phoneDraft = createSlice({
  name: 'phoneDraft',
  initialState,
  reducers: {
    setPhone(state, action: PayloadAction<string>) {
      state.phone = action.payload;
    },
    clear: () => initialState,
  },
  selectors: {
    selectPhone: (state) => state.phone,
  },
});
