"use client";

import React from "react";
import BoardColumn from "./board-column";
import {
  createTaskAction,
  updateTaskAction,
  type TaskActionInput,
} from "../action";
import type { TaskFormData } from "./task-detail-modal";

interface KanbanBoardProps {
  projectId: number;
  notStartedTasks?: any[];
  inProgressTasks?: any[];
  completedTasks?: any[];
  onSelectTask: (task: any) => void;
  onOpenCreate?: (status: string) => void;
}
export default function KanbanBoard({
  notStartedTasks = [],
  inProgressTasks = [],
  completedTasks = [],
  onSelectTask,
  onOpenCreate,
}: KanbanBoardProps) {
  const getCategoryNames = (task: any): string[] => {
    const names: string[] = [];

    if (Array.isArray(task?.taskCategories)) {
      for (const tc of task.taskCategories) {
        const name = tc?.category?.name ?? tc?.name;
        if (typeof name === "string" && name.trim().length > 0) {
          names.push(name.trim());
        }
      }
    }

    if (Array.isArray(task?.categories)) {
      for (const c of task.categories) {
        const name = typeof c === "string" ? c : c?.name;
        if (typeof name === "string" && name.trim().length > 0) {
          names.push(
            ...name
              .split(/[,、]/)
              .map((s) => s.trim())
              .filter(Boolean),
          );
        }
      }
    }

    if (
      typeof task?.categoryName === "string" &&
      task.categoryName.trim().length > 0
    ) {
      names.push(
        ...task.categoryName
          .split(/[,、]/)
          .map((s) => s.trim())
          .filter(Boolean),
      );
    }

    return Array.from(new Set(names));
  };

  const getCategoryName = (task: any) => {
    return getCategoryNames(task)[0];
  };

  const getPriorityText = (priority: string) => {
    switch (priority) {
      case "HIGH":
        return "高";
      case "MEDIUM":
        return "中";
      case "LOW":
        return "低";
      default:
        return priority;
    }
  };
  const handleSaveTask = async (
    formData: TaskFormData,
    originalTask: any | null,
  ) => {
    const payload: TaskActionInput = {
      title: formData.title,
      description: formData.description,
      status: formData.status,
      targetDate: formData.targetDate,
      dueDate: formData.dueDate,
      priority: formData.priority,
      categoryName: formData.categoryName,
      categories: formData.categories,
    };

    try {
      if (originalTask?.id) {
        await updateTaskAction(projectId, Number(originalTask.id), payload);
      } else {
        await createTaskAction(projectId, payload);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "タスクの保存に失敗しました。";
      window.alert(message);
      throw error; // モーダル側で onClose() されないように再スロー
    }
  };

  const columns = [
    {
      key: "not-started",
      status: "TODO" as const,
      title: "未着手",
      tasks: notStartedTasks,
      dotClass: "bg-gray-400",
      columnClass: "bg-gray-100",
    },
    {
      key: "in-progress",
      status: "IN_PROGRESS" as const,
      title: "進行中",
      tasks: inProgressTasks,
      dotClass: "bg-blue-300",
      columnClass: "bg-blue-50",
    },
    {
      key: "completed",
      status: "DONE" as const,
      title: "完了",
      tasks: completedTasks,
      dotClass: "bg-blue-500",
      columnClass: "bg-blue-100",
    },
  ];

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4 md:gap-5 lg:gap-6 min-w-[600px] sm:min-w-[720px] md:min-w-[860px] xl:min-w-0 items-stretch">
        {columns.map((column) => (
          <BoardColumn
            key={column.key}
            status={column.status}
            title={column.title}
            tasks={column.tasks}
            dotClass={column.dotClass}
            columnClass={column.columnClass}
            getCategoryName={getCategoryName}
            getCategoryNames={getCategoryNames}
            getPriorityText={getPriorityText}
            onSelectTask={onSelectTask}
            onOpenCreate={onOpenCreate}
          />
        ))}
      </div>
    </div>
  );
}
