"use client";

import React, { useEffect, useState } from "react";
import { X, Trash2 } from "lucide-react";

export interface TaskFormData {
  id?: number | string;
  title: string;
  description: string;
  status: "TODO" | "IN_PROGRESS" | "DONE" | string;
  targetDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  priority: "HIGH" | "MEDIUM" | "LOW" | string;
  categoryName: string; // 元の入力文字列
  categories: string[]; // 半角・全角カンマで分割したカテゴリー一覧
}

export type EditableTaskData = TaskFormData;

interface TaskDetailModalProps {
  isOpen: boolean;
  task: any | null;
  defaultStatus?: string;
  onClose: () => void;
  onSave?: (formData: TaskFormData, originalTask: any | null) => Promise<void> | void;
  onDelete?: (task: any) => Promise<void> | void;
}

function toDateInputValue(dateValue: any): string {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * 半角カンマ(,)と全角カンマ(、)でカテゴリーを分割し、空白除去・重複排除を行う
 */
export function parseCategories(rawCategory: string): string[] {
  if (!rawCategory) return [];
  const parts = rawCategory
    .split(/[,、]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return Array.from(new Set(parts));
}

function extractInitialCategories(task: any): string[] {
  if (!task) return [];
  if (Array.isArray(task.taskCategories) && task.taskCategories.length > 0) {
    const names = task.taskCategories
      .map((tc: any) => tc?.category?.name ?? tc?.name)
      .filter(
        (name: any): name is string =>
          typeof name === "string" && name.trim().length > 0,
      )
      .map((name: string) => name.trim());
    return Array.from(new Set(names));
  }
  if (Array.isArray(task.categories)) {
    return parseCategories(
      task.categories
        .map((c: any) => (typeof c === "string" ? c : c?.name ?? ""))
        .join(","),
    );
  }
  if (typeof task.categoryName === "string" && task.categoryName.trim().length > 0) {
    return parseCategories(task.categoryName);
  }
  return [];
}

export default function TaskDetailModal({
  isOpen,
  task,
  defaultStatus = "TODO",
  onClose,
  onSave,
  onDelete,
}: TaskDetailModalProps) {
  const isCreateMode = !task;
  const showDeleteButton = !isCreateMode && Boolean(onDelete);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<string>("TODO");
  const [targetDate, setTargetDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<string>("MEDIUM");
  const [categoryInput, setCategoryInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (task) {
      setTitle(task.title ?? "");
      setDescription(task.description ?? "");
      setStatus(task.status ?? "TODO");
      setTargetDate(toDateInputValue(task.targetDate));
      setDueDate(toDateInputValue(task.dueDate));
      setPriority(task.priority ?? "MEDIUM");
      setCategoryInput(extractInitialCategories(task).join(", "));
    } else {
      setTitle("");
      setDescription("");
      setStatus(defaultStatus || "TODO");
      setTargetDate("");
      setDueDate("");
      setPriority("MEDIUM");
      setCategoryInput("");
    }
  }, [isOpen, task, defaultStatus]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const trimmedTitle = title.trim();
  const isTitleEmpty = trimmedTitle.length === 0;
  const isSaveDisabled = isTitleEmpty || isSubmitting;

  const validateBeforeSubmit = (categories: string[]): string | null => {
    if (!trimmedTitle) {
      return "タスクの保存に失敗しました。：タイトルを入力してください。";
    }
    // タイトル：101文字以上でエラー
    if (title.length >= 101) {
      return "タスクの保存に失敗しました。：タイトルは100文字以内で入力してください。";
    }
    // 説明：1001文字以上でエラー
    if (description.length >= 1001) {
      return "説明は1000文字以内で入力してください。";
    }
    // カテゴリー：1つあたり31文字以上でエラー（複数合計が31文字以上でも各要素30文字以下ならOK）
    const overLengthCategory = categories.find((cat) => cat.length >= 31);
    if (overLengthCategory) {
      return `タスクの保存に失敗しました。：カテゴリー「${overLengthCategory}」は30文字以内で入力してください。`;
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaveDisabled) return;

    const parsedCategories = parseCategories(categoryInput);
    const errorMessage = validateBeforeSubmit(parsedCategories);
    if (errorMessage) {
      window.alert(errorMessage);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: TaskFormData = {
        id: task?.id,
        title: trimmedTitle,
        description,
        status,
        targetDate,
        dueDate,
        priority,
        categoryName: parsedCategories.join(", "),
        categories: parsedCategories,
      };
      await onSave?.(payload, task ?? null);
      onClose();
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "タスクの保存中にエラーが発生しました。",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!task || !onDelete || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onDelete(task);
      onClose();
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "タスクの削除中にエラーが発生しました。",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-detail-modal-title"
        className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 pb-3 mb-4">
          <h2
            id="task-detail-modal-title"
            className="text-lg font-bold text-gray-900"
          >
            {isCreateMode ? "新規タスク作成" : "タスク詳細"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="閉じる"
            className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* フォーム */}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          {/* 1. タイトル */}
          <div className="flex flex-col">
            <label
              htmlFor="task-title"
              className="font-medium text-gray-700 mb-1"
            >
              タイトル <span className="text-red-500">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="タスク名を入力..."
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-gray-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* 2. 説明 */}
          <div className="flex flex-col">
            <label
              htmlFor="task-description"
              className="font-medium text-gray-700 mb-1"
            >
              説明
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="タスクの詳細を入力..."
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-gray-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* 3. ステータス */}
          <div className="flex flex-col">
            <label
              htmlFor="task-status"
              className="font-medium text-gray-700 mb-1"
            >
              ステータス
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-gray-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="TODO">未着手</option>
              <option value="IN_PROGRESS">進行中</option>
              <option value="DONE">完了</option>
            </select>
          </div>

          {/* 4. 実施予定日 */}
          <div className="flex flex-col">
            <label
              htmlFor="task-target-date"
              className="font-medium text-gray-700 mb-1"
            >
              実施予定日
            </label>
            <input
              id="task-target-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-gray-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* 5. 期日 */}
          <div className="flex flex-col">
            <label
              htmlFor="task-due-date"
              className="font-medium text-gray-700 mb-1"
            >
              期日
            </label>
            <input
              id="task-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-gray-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* 6. 優先度 */}
          <div className="flex flex-col">
            <label
              htmlFor="task-priority"
              className="font-medium text-gray-700 mb-1"
            >
              優先度
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-gray-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="LOW">低</option>
              <option value="MEDIUM">中</option>
              <option value="HIGH">高</option>
            </select>
          </div>

          {/* 7. カテゴリー */}
          <div className="flex flex-col">
            <label
              htmlFor="task-category"
              className="font-medium text-gray-700 mb-1"
            >
              カテゴリー
            </label>
            <input
              id="task-category"
              type="text"
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value)}
              placeholder="例: 仕事, デザイン、レビュー"
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-gray-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* アクションボタン */}
          <div className="flex flex-col items-center pt-2">
            <div
              className={`flex items-center justify-center gap-3 w-full ${
                showDeleteButton ? "pb-4 border-b border-gray-200" : ""
              }`}
            >
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="min-w-[100px] h-9 inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={isSaveDisabled}
                className="min-w-[100px] h-9 inline-flex items-center justify-center rounded-md bg-sky-500 px-4 text-xs sm:text-sm font-medium text-white hover:bg-sky-600 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
              >
                {isSubmitting ? "保存中..." : "保存"}
              </button>
            </div>

            {showDeleteButton && (
              <div className="flex items-center justify-center pt-3">
                <button
                  type="button"
                  onClick={handleDeleteClick}
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>このタスクを削除</span>
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}