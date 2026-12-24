"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import KanbanBoard from "./kanban-board";
import TaskDetailModal, { type TaskFormData } from "./task-detail-modal";
import {
  createTaskAction,
  updateTaskAction,
  deleteTaskAction,
  getCompletionAdviceAction,
} from "../action";
import CompletedModal from "./completed-modal";

interface TaskViewProps {
  project: any;
  tasks: any[];
  allTasks?: any[];
  initialSearchQuery?: string;
}

const SEARCH_DEBOUNCE_MS = 500;

function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "_").trim() || "project";
}

/**
 * 入力が止まってから delayMs ミリ秒後に値を反映するデバウンスフック
 */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [value, delayMs]);

  return debouncedValue;
}

function splitCategoriesInput(formData: TaskFormData): string[] {
  const source: string[] = [];
  if (Array.isArray((formData as any).categories)) {
    source.push(...(formData as any).categories);
  }
  if (formData.categoryName) {
    source.push(...formData.categoryName.split(/[,、|]/));
  }
  const cleaned = source
    .map((item) => String(item).trim())
    .filter((item) => item.length > 0);
  return Array.from(new Set(cleaned));
}

/**
 * 保存後のタスクオブジェクトにカテゴリ情報が欠けている場合、入力値や既存値から補完して表示ズレを防ぐ
 */
function mergeTaskWithCategories(
  serverTask: any,
  fallbackTask: any | null,
  categories: string[],
) {
  const hasTaskCategories =
    Array.isArray(serverTask?.taskCategories) &&
    serverTask.taskCategories.length > 0;
  const hasCategoriesArray =
    Array.isArray(serverTask?.categories) && serverTask.categories.length > 0;
  const hasCategoryName =
    typeof serverTask?.categoryName === "string" &&
    serverTask.categoryName.trim().length > 0;

  if (hasTaskCategories || hasCategoriesArray || hasCategoryName) {
    return serverTask;
  }

  const fallbackCategories =
    categories.length > 0
      ? categories
      : Array.isArray(fallbackTask?.categories)
        ? fallbackTask.categories
        : [];

  return {
    ...fallbackTask,
    ...serverTask,
    categories: fallbackCategories,
    categoryName:
      serverTask?.categoryName ||
      fallbackCategories.join(", ") ||
      fallbackTask?.categoryName ||
      "",
    taskCategories:
      Array.isArray(serverTask?.taskCategories) &&
      serverTask.taskCategories.length > 0
        ? serverTask.taskCategories
        : Array.isArray(fallbackTask?.taskCategories)
          ? fallbackTask.taskCategories
          : fallbackCategories.map((name, idx) => ({
              id: `temp-${idx}-${name}`,
              category: { name },
            })),
  };
}
function upsertTaskById(list: any[], nextTask: any): any[] {
  const exists = list.some((item) => item.id === nextTask.id);
  if (!exists) {
    return [nextTask, ...list];
  }
  return list.map((item) => (item.id === nextTask.id ? nextTask : item));
}

export default function TaskView({
  project,
  tasks = [],
  allTasks,
  initialSearchQuery = "",
}: TaskViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [items, setItems] = useState<any[]>(tasks);
  // 検索キーワードを検索バーの初期値として設定
  const [projectAllTasks, setProjectAllTasks] = useState<any[]>(
    allTasks ?? tasks,
  );

  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery);
  const debouncedSearchQuery = useDebouncedValue(
    searchQuery,
    SEARCH_DEBOUNCE_MS,
  );
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [createStatus, setCreateStatus] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [completionModal, setCompletionModal] = useState<{
    isOpen: boolean;
    advice: string;
  }>({
    isOpen: false,
    advice: "",
  });
  // 初回レンダリング時の不要な URL 更新を回避するフラグ
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    setItems(tasks);
  }, [tasks]);
  // サーバーから渡される全件タスクの更新に追従させる
  useEffect(() => {
    setProjectAllTasks(allTasks ?? tasks);
  }, [allTasks, tasks]);
  // ページ遷移やリロードで initialSearchQuery が変わった場合に検索バーへ反映
  useEffect(() => {
    setSearchQuery(initialSearchQuery ?? "");
  }, [initialSearchQuery]);

  // デバウンス後の検索キーワードを URL の ?search= に同期
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    const trimmed = debouncedSearchQuery.trim();
    const currentSearch = (
      searchParams.get("search") ??
      searchParams.get("q") ??
      ""
    ).trim();

    if (trimmed === currentSearch) return;

    const params = new URLSearchParams(searchParams.toString());
    if (trimmed) {
      params.set("search", trimmed);
      params.delete("q");
    } else {
      params.delete("search");
      params.delete("q");
    }

    const nextQuery = params.toString();
    const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    router.replace(nextUrl, { scroll: false });
  }, [debouncedSearchQuery, pathname, router, searchParams]);

  const isModalOpen = selectedTask !== null || createStatus !== null;

  const handleOpenCreate = (status: string = "TODO") => {
    setSelectedTask(null);
    setCreateStatus(status || "TODO");
  };

  const handleSelectTask = (task: any) => {
    setCreateStatus(null);
    setSelectedTask(task);
  };

  const handleCloseModal = () => {
    setSelectedTask(null);
    setCreateStatus(null);
  };

  // DONE への遷移時のみチェックする関数
  const checkTransitionToDoneAndOpenModal = async (
    nextAllTasks: any[],
    prevStatus: string | undefined,
    nextStatus: string | undefined,
  ) => {
    // すでに DONE だった場合は発火させない
    if (prevStatus === "DONE" || nextStatus !== "DONE") return;
    // もし「全タスク完了時のみ」という条件も残す場合（不要ならこの3行は削除）
    const hasTasks = nextAllTasks.length > 0;
    const allDone =
      hasTasks && nextAllTasks.every((item: any) => item.status === "DONE");
    if (!allDone) return;

    const result = await getCompletionAdviceAction();
    setCompletionModal({
      isOpen: true,
      advice: result.advice,
    });
  };
  const handleSaveTask = async (
    formData: TaskFormData,
    originalTask: any | null,
  ) => {
    const projectId = Number(project?.id);
    const categories = splitCategoriesInput(formData);

    if (!originalTask) {
      const res = await createTaskAction(projectId, {
        title: formData.title,
        description: formData.description,
        status: formData.status,
        targetDate: formData.targetDate,
        dueDate: formData.dueDate,
        priority: formData.priority,
        categoryName: categories.join(", "),
        categories,
      });

      if (res?.task) {
        const mergedTask = mergeTaskWithCategories(res.task, null, categories);
        setItems((prev) => [mergedTask, ...prev]);
      }
      return;
    }

    const res = await updateTaskAction(projectId, Number(originalTask.id), {
      title: formData.title,
      description: formData.description,
      status: formData.status,
      targetDate: formData.targetDate,
      dueDate: formData.dueDate,
      priority: formData.priority,
      categoryName: categories.join(", "),
      categories,
    });

    if (res?.task) {
      const prevStatus = originalTask.status;
      const mergedTask = mergeTaskWithCategories(
        res.task,
        originalTask,
        categories,
      );
      const nextItems = items.map((item) =>
        item.id === originalTask.id ? mergedTask : item,
      );

      setItems(nextItems);
      setSelectedTask((prev: any | null) =>
        prev && prev.id === originalTask.id ? mergedTask : prev,
      );

      const nextAllTasks = upsertTaskById(projectAllTasks, mergedTask);
      setProjectAllTasks(nextAllTasks);

      await checkTransitionToDoneAndOpenModal(
        nextAllTasks,
        prevStatus,
        mergedTask.status,
      );
    }
  };

  const handleDeleteTask = async (target: any) => {
    const projectId = Number(project?.id);
    await deleteTaskAction(projectId, Number(target.id));
    setItems((prev) => prev.filter((item) => item.id !== target.id));
    setProjectAllTasks((prev) => prev.filter((item) => item.id !== target.id));
  };

  const handleDownloadCsv = async () => {
    if (isDownloading) return;
    setIsDownloading(true);

    let objectUrl: string | null = null;
    let anchor: HTMLAnchorElement | null = null;

    try {
      const projectId = Number(project?.id);
      if (!Number.isInteger(projectId) || projectId <= 0) {
        throw new Error(
          "プロジェクトIDが不正なため、CSVをダウンロードできません。",
        );
      }

      const trimmedSearch = searchQuery.trim();
      const queryString = trimmedSearch
        ? `?search=${encodeURIComponent(trimmedSearch)}`
        : "";
      const endpoint = `/api/projects/${projectId}/tasks/csv${queryString}`;

      const response = await fetch(endpoint, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        let detail = "";
        try {
          const bodyText = await response.text();
          if (bodyText) {
            detail = `: ${bodyText.slice(0, 120)}`;
          }
        } catch {
          // レスポンステキストの取得失敗時はステータスのみ表示
        }
        throw new Error(
          `CSVのダウンロードに失敗しました（ステータス: ${response.status}${detail}）`,
        );
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error("ダウンロードするCSVデータが空でした。");
      }

      const baseName = project?.name
        ? sanitizeFileName(String(project.name))
        : `project-${projectId}`;

      objectUrl = URL.createObjectURL(blob);
      anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `${baseName}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
    } catch (error) {
      console.error("CSV download failed:", error);
      const message =
        error instanceof Error && error.message
          ? error.message
          : "CSVのダウンロード中にエラーが発生しました。";
      window.alert(message);
    } finally {
      if (anchor) {
        anchor.remove();
      }
      if (objectUrl) {
        const urlToRevoke = objectUrl;
        window.setTimeout(() => {
          URL.revokeObjectURL(urlToRevoke);
        }, 1500);
      }
      setIsDownloading(false);
    }
  };

  const filteredTasks = useMemo(() => {
    const keyword = debouncedSearchQuery.trim().toLowerCase();
    if (!keyword) return items;

    return items.filter((task: any) =>
      String(task.title ?? "")
        .toLowerCase()
        .includes(keyword),
    );
  }, [items, debouncedSearchQuery]);

  const notStartedTasks = filteredTasks.filter(
    (task: any) => task.status === "TODO",
  );
  const inProgressTasks = filteredTasks.filter(
    (task: any) => task.status === "IN_PROGRESS",
  );
  const completedTasks = filteredTasks.filter(
    (task: any) => task.status === "DONE",
  );

  return (
    <main className="max-w-7xl mx-auto px-4 pt-3 pb-2">
      {/* 戻るリンク */}
      <div className="mb-2">
        <Link
          href="/"
          className="text-xs sm:text-sm text-sky-600 hover:underline inline-flex items-center gap-1 font-medium"
        >
          &larr; プロジェクト一覧に戻る
        </Link>
      </div>

      {/* ヘッダー部分 */}
      <div className="flex items-center gap-2.5 sm:gap-3 mb-3">
        <div className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 bg-sky-500 rounded-md text-white text-xs sm:text-sm font-bold shrink-0">
          ✓
        </div>
        <h1 className="text-xl sm:text-2xl font-bold">
          {project?.name ?? "プロジェクト"}
        </h1>
      </div>

      {/* ツールバー（ステータス別 / 検索 / CSVダウンロード） */}
      <div className="w-full mb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              className="bg-sky-500 text-white px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-md text-xs sm:text-sm font-medium shrink-0"
            >
              ステータス別
            </button>

            <div className="min-w-0 flex-1 max-w-[200px] sm:max-w-xs">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="タスク名で検索..."
                className="w-full border border-gray-300 rounded-md px-2.5 py-1.5 sm:py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              aria-label="CSVダウンロード"
              onClick={handleDownloadCsv}
              disabled={isDownloading}
              className="inline-flex items-center justify-center gap-1.5 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap transition-colors"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4 shrink-0"
                aria-hidden="true"
              >
                <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
                <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
              </svg>
              <span>{isDownloading ? "出力中..." : "CSVダウンロード"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* カンバンボード */}
      <KanbanBoard
        notStartedTasks={notStartedTasks}
        inProgressTasks={inProgressTasks}
        completedTasks={completedTasks}
        onSelectTask={handleSelectTask}
        onOpenCreate={handleOpenCreate}
      />

      {/* タスク作成・詳細モーダル */}
      <TaskDetailModal
        key={
          selectedTask
            ? `task-${selectedTask.id}`
            : `create-${createStatus ?? "none"}`
        }
        isOpen={isModalOpen}
        task={selectedTask}
        defaultStatus={createStatus ?? "TODO"}
        onClose={handleCloseModal}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      {/* 全完了モーダル */}
      <CompletedModal
        isOpen={completionModal.isOpen}
        advice={completionModal.advice}
        onClose={() => setCompletionModal({ isOpen: false, advice: "" })}
      />
    </main>
  );
}
