import { useEffect, useState } from 'react';

/**
 * 남은 시간(초) — 끝나는 시각에서 지금을 뺀다.
 * 1초마다 1씩 빼면, 다른 탭을 보는 동안 브라우저가 타이머를 늦춰 시간이 어긋난다.
 */
export function useCountdown() {
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const isRunning = left > 0;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    // 정리 함수 — 시간이 다 되거나 화면이 사라지면 타이머를 멈춘다
    return () => clearInterval(timer);
  }, [isRunning]);

  const start = (seconds: number) => {
    const at = Date.now();
    setNow(at);
    setEndsAt(at + seconds * 1000);
  };
  return { left, start };
}
