/** gate-core.mjs 타입 (vite.config.ts 에서 가져다 쓸 때 편집기용) */
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface Gate {
  token: string;
  script: () => string;
  inject: (html: string) => string;
  handle: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;
}
export function createGate(opts?: { port?: () => number }): Gate;
export function send(res: ServerResponse, status: number, body: string | Buffer, headers?: Record<string, string>): void;
export function json(res: ServerResponse, status: number, obj: unknown): void;
