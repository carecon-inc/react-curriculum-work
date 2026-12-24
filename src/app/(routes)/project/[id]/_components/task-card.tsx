"use client";

import React from "react";
import { FileText, Calendar, Flag } from "lucide-react";

interface TaskCardProps {
  task: any;
  categoryName?: string;
  categoryNames?: string[];
  priorityText?: string;
  onSelectTask: (task: any) => void;
}

function resolveCardCategories(
  task: any,
  categoryNames?: string[],
  categoryName?: string,
): string[] {
  const collected: string[] = [];

  if (Array.isArray(categoryNames)) {
    for (const name of categoryNames) {
      if (typeof name === "string" && name.trim().length > 0) {
        collected.push(
          ...name
            .split(/[,、]/)
            .map((s) => s.trim())
            .filter(Boolean),
        );
      }
    }
  }

  if (collected.length === 0 && Array.isArray(task?.taskCategories)) {
    for (const tc of task.taskCategories) {
      const name = tc?.category?.name ?? tc?.name;
      if (typeof name === "string" && name.trim().length > 0) {
        collected.push(name.trim());
      }
    }
  }

  if (collected.length === 0 && Array.isArray(task?.categories)) {
    for (const c of task.categories) {
      const name = typeof c === "string" ? c : c?.name;
      if (typeof name === "string" && name.trim().length > 0) {
        collected.push(
          ...name
            .split(/[,、]/)
            .map((s) => s.trim())
            .filter(Boolean),
        );
      }
    }
  }

  if (
    collected.length === 0 &&
    typeof categoryName === "string" &&
    categoryName.trim().length > 0
  ) {
    collected.push(
      ...categoryName
        .split(/[,、]/)
        .map((s) => s.trim())
        .filter(Boolean),
    );
  }

  if (
    collected.length === 0 &&
    typeof task?.categoryName === "string" &&
    task.categoryName.trim().length > 0
  ) {
    collected.push(
      ...task.categoryName
        .split(/[,、]/)
        .map((s) => s.trim())
        .filter(Boolean),
    );
  }

  return Array.from(new Set(collected));
}

export default function TaskCard({
  task,
  categoryName,
  categoryNames,
  priorityText,
  onSelectTask,
}: TaskCardProps) {
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "HIGH":
        return "text-red-500";
      case "MEDIUM":
        return "text-yellow-500";
      case "LOW":
        return "text-green-500";
      default:
        return "text-gray-500";
    }
  };

  const priorityColorClass = getPriorityColor(task.priority);
  const displayCategories = resolveCardCategories(
    task,
    categoryNames,
    categoryName,
  );

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.currentTarget.blur();
        onSelectTask(task);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectTask(task);
        }
      }}
      className="cursor-pointer select-none bg-white border border-gray-200 hover:border-sky-300 rounded-lg p-3 shadow-sm hover:shadow transition-all space-y-2 text-xs text-left outline-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0"
    >
      {/* 1. タイトル */}
      <div className="flex min-w-0 items-start gap-1.5 font-medium text-sm text-gray-900">
        <FileText className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
        <span className="min-w-0 flex-1 line-clamp-2 break-words">
          {task.title}
        </span>
      </div>
      {/* 2. カテゴリ（複数すべて表示） */}
      {displayCategories.length > 0 && (
        <div className="pl-5 flex flex-wrap gap-1.5">
          {displayCategories.map((cat) => (
            <span
              key={cat}
              className="bg-sky-500 text-white px-2 py-0.5 rounded font-medium text-[10px]"
            >
              {cat}
            </span>
          ))}
        </div>
      )}

      {/* 3. 実施日、期日、優先度 */}
      <div className="pl-5 flex flex-col gap-1 pt-1">
        {task.targetDate && (
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span className="w-12 shrink-0 text-blue-500 font-medium">
              実施日:
            </span>
            <span className="text-gray-700">
              {new Date(task.targetDate)
                .toLocaleDateString("ja-JP", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                })
                .replaceAll("/", "-")}
            </span>
          </div>
        )}

        {task.dueDate && (
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="w-12 shrink-0 text-gray-400 font-medium">
              期日:
            </span>
            <span className="text-gray-700">
              {new Date(task.dueDate)
                .toLocaleDateString("ja-JP", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                })
                .replaceAll("/", "-")}
            </span>
          </div>
        )}

        {task.priority && (
          <div className="flex items-center gap-1.5">
            <Flag className={`w-3.5 h-3.5 ${priorityColorClass} shrink-0`} />
            <span className={`w-12 shrink-0 font-medium ${priorityColorClass}`}>
              優先度:
            </span>
            <span className={`font-medium ${priorityColorClass}`}>
              {priorityText}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
