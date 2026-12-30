import type { ReactNode } from 'react';
import { button } from '../styles';

interface ModalProps {
  title: string;
  /** 닫아 달라고 부모에게 알린다 */
  onClose: () => void;
  children: ReactNode;
}

/** 화면에 나타나는 순간 연다 — 뒤 화면 막기 · Esc 로 닫기는 브라우저가 해 준다 */
const show = (dialog: HTMLDialogElement | null) => {
  dialog?.showModal();
};

/** 팝업(자식) — 열려 있는지는 모른다. 부모가 그리면 보이고, 그리지 않으면 사라진다 */
export function Modal({ title, onClose, children }: ModalProps) {
  return (
    <dialog ref={show} onClose={onClose} aria-label={title} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl bg-white p-5 text-gray-900 backdrop:bg-black/50">
      <form method="dialog" className="mb-4 flex items-center justify-between gap-3">
        <b className="text-base">{title}</b>
        <button className={button}>닫기</button>
      </form>
      {children}
    </dialog>
  );
}
