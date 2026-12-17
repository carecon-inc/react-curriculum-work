"use client";

import React from "react";

interface CompletedModalProps {
  isOpen: boolean;
  advice: string;
  onClose: () => void;
}

export default function CompletedModal({
  isOpen,
  advice,
  onClose,
}: CompletedModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="completed-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[520px] rounded-2xl bg-white px-6 pt-10 pb-6 shadow-2xl border border-gray-100"
      >
        {/* 右上の閉じるボタン（×） */}
        <button
          type="button"
          onClick={onClose}
          aria-label="モーダルを閉じる"
          className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
          </svg>
        </button>

        {/* 中央上部のバッジ */}
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100/80 text-3xl select-none">
          🎉
        </div>

        {/* タイトル・サブテキスト */}
        <div className="text-center mb-5">
          <h2
            id="completed-modal-title"
            className="text-xl sm:text-2xl font-bold text-gray-900 mb-1.5"
          >
            🎉全タスク完了🎉
          </h2>
          <p className="text-sm text-gray-500">
            お疲れ様でした。全てのタスクを達成しました！
          </p>
        </div>

        {/* アドバイス引用ボックス */}
        <div className="rounded-xl border border-gray-200 bg-gray-50/40 px-5 py-4 mb-6 text-center">
          <p className="text-sm sm:text-[15px] text-gray-700 leading-relaxed">
            “{advice}”
          </p>
        </div>

        {/* 下部の閉じるボタン */}
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-sky-500 hover:bg-sky-600 active:bg-sky-700 py-3 text-sm sm:text-base font-semibold text-white transition-colors"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}
