/**
 * 파일 · 이미지 응답 형식 판단 공통 — Swagger 변환(응답 종류) · API 테스트(응답 본문 표시)가 같이 쓴다.
 */

/** 파일 · 이미지로 받는 형식 (image/png · application/pdf · application/octet-stream · audio · video · zip · 오피스 문서 …) */
export const FILE_MEDIA = /^(image|audio|video|font)\/|^application\/(octet-stream|pdf|zip|x-zip|gzip|x-tar|vnd\.|msword|x-download|force-download)/i;

/** content-type 헤더 값이 파일 · 이미지인가 (charset 등 뒤쪽은 무시) */
export const isFileMedia = (contentType: string | null | undefined) => !!contentType && FILE_MEDIA.test(contentType.trim());

/** 글자로 보여도 되는 파일 형식 (SVG 는 XML 글자) */
export const isTextualMedia = (contentType: string | null | undefined) => !!contentType && /svg|xml/i.test(contentType);

/** 바이트 수 → 읽기 쉬운 크기 (예: 2.4 KB) */
export const byteSize = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
