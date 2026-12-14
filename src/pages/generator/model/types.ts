/** 저장해 둔 입력값 */
export interface Preset {
  name: string;
  savedAt: string;
  input: unknown;
}

/** 열려 있는 팝업 */
export type Dialog = null | 'settings' | 'savePreset' | 'presets' | 'reset';
