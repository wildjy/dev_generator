import type { FormField, FormInput, FormSettings } from './types';

let seq = 0;
export const newFieldId = () => `f${Date.now().toString(36)}${(seq++).toString(36)}`;

export const emptyField = (partial: Partial<FormField> = {}): FormField => ({
  id: newFieldId(),
  name: '',
  label: '',
  type: 'string',
  control: 'text',
  in: 'body',
  required: false,
  nullable: false,
  defaultValue: '',
  options: '',
  rules: {},
  message: '',
  ...partial,
});

export const defaultFormInput = (): FormInput => ({
  api: null,
  kind: 'form',
  name: '',
  description: '',
  fields: [],
  fixed: [],
  resetAfterSubmit: true,
});

export const defaultFormSettings = (): FormSettings => ({
  apiImportPath: '../api',
  queriesImportPath: '../queries/{domain}.queries',
  mutationsImportPath: '../queries/{domain}.mutations',
  serverErrorsKey: 'errors',
  serverFieldKey: 'field',
  serverMessageKey: 'message',
});
