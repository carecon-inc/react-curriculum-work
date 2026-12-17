"use client";

import React from "react";
import TaskCard from "./task-card";

interface BoardColumnProps {
  status?: "TODO" | "IN_PROGRESS" | "DONE" | string;
  title: string;
  tasks?: any[];
  dotClass: string;
  columnClass: string;
  getCategoryName: (task: any) => string | undefined;
  getCategoryNames?: (task: any) => string[];
  getPriorityText: (priority: string) => string;
  onSelectTask: (task: any) => void;
  onOpenCreate?: (status: string) => void;
}

export default function BoardColumn({
  status = "TODO",
  title,
  tasks = [],
  dotClass,
  columnClass,
  getCategoryName,
  getCategoryNames,
  getPriorityText,
  onSelectTask,
  onOpenCreate,
}: BoardColumnProps) {
  const hasTasks = tasks.length > 0;

  return (
    <div
      className={`min-w-0 rounded-lg border p-2.5 sm:p-4 min-h-[240px] h-full flex flex-col ${columnClass}`}
    >
      {/* カラムヘッダー（ステータス色ドット + タイトル + 件数） */}
      <div className="flex justify-between items-center mb-3 gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            aria-hidden="true"
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`}
          />
          <h3 className="font-bold text-sm sm:text-base truncate">{title}</h3>
        </div>
        <span className="text-gray-500 text-xs sm:text-sm shrink-0">
          {tasks.length}
        </span>
      </div>

      {/* カラム内のタスクカード群 */}
      {hasTasks && (
        <div className="space-y-3 mb-3 min-w-0">
          {tasks.map((task: any) => {
            const categoryNames = getCategoryNames ? getCategoryNames(task) : [];
            return (
              <div
                key={task.id}
                className="min-w-0 outline-none focus:outline-none focus-within:outline-none"
              >
                <TaskCard
                  task={task}
                  categoryName={getCategoryName(task)}
                  categoryNames={categoryNames}
                  priorityText={getPriorityText(task.priority)}
                  onSelectTask={onSelectTask}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* タスクカードのすぐ下に配置＋スカイブルー配色 */}
      <div className={hasTasks ? "pt-1" : "mt-2"}>
        <button
          type="button"
          onClick={() => onOpenCreate?.(status)}
          className="w-full text-left text-sky-600 hover:bg-sky-200 hover:text-sky-700 active:bg-sky-100 text-xs sm:text-sm font-medium py-1.5 px-2 rounded-md transition-colors truncate outline-none focus:outline-none"
        >
          + New item
        </button>
      </div>
    </div>
  );
}