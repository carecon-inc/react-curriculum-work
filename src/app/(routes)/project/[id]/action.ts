"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { fetchAdviceFromExternalApi } from "@/lib/api-client";

export async function getCompletionAdviceAction(): Promise<{
  advice: string;
}> {
  const advice = await fetchAdviceFromExternalApi();
  return { advice };
}

const VALID_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
type TaskStatus = (typeof VALID_STATUSES)[number];

const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
type TaskPriority = (typeof VALID_PRIORITIES)[number];

export interface TaskActionInput {
  title: string;
  description?: string;
  status?: string;
  targetDate?: string; // YYYY-MM-DD または空文字
  dueDate?: string; // YYYY-MM-DD または空文字
  priority?: string;
  categoryName?: string;
  categories?: string[];
}

function normalizeStatus(status?: string): TaskStatus {
  if (status && VALID_STATUSES.includes(status as TaskStatus)) {
    return status as TaskStatus;
  }
  return "TODO";
}

function normalizePriority(priority?: string): TaskPriority {
  if (priority && VALID_PRIORITIES.includes(priority as TaskPriority)) {
    return priority as TaskPriority;
  }
  return "MEDIUM";
}

function parseOptionalDate(dateStr?: string): Date | null {
  if (!dateStr || dateStr.trim() === "") return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("日付の形式が正しくありません。");
  }
  return parsed;
}

/**
 * 半角カンマ(,)と全角カンマ(、)で分割し、空白除去・空要素除外・重複排除を行う
 */
function parseCategoryList(data: TaskActionInput): string[] {
  const rawItems: string[] = [];

  if (Array.isArray(data.categories)) {
    rawItems.push(...data.categories);
  }
  if (data.categoryName) {
    rawItems.push(...data.categoryName.split(/[,、]/));
  }

  const cleaned = rawItems
    .map((item) => String(item).trim())
    .filter((item) => item.length > 0);

  return Array.from(new Set(cleaned));
}

function validateTaskInput(data: TaskActionInput) {
  if (!data.title || data.title.trim() === "") {
    throw new Error("タイトルは必須です。");
  }
  // 101文字以上でエラー（100文字以下はOK）
  if (data.title.length >= 101) {
    throw new Error("タイトルは100文字以内で入力してください。");
  }
  // 1001文字以上でエラー（1000文字以下はOK）
  if (data.description && data.description.length >= 1001) {
    throw new Error("説明は1000文字以内で入力してください。");
  }

  // 分割後の「1つのカテゴリー」が31文字以上でエラー（複数合計が31文字以上でも各要素30文字以下ならOK）
  const categoryList = parseCategoryList(data);
  if (categoryList.some((name) => name.length >= 31)) {
    throw new Error("1つのカテゴリーは30文字以内で入力してください。");
  }
}

const taskInclude = {
  taskCategories: {
    include: { category: true },
  },
};

async function syncTaskCategories(
  tx: any,
  taskId: number,
  categoryNames: string[],
) {
  await tx.taskCategory.deleteMany({
    where: { taskId },
  });

  for (const name of categoryNames) {
    const existingCategory = await tx.category.findFirst({
      where: { name },
    });

    const category =
      existingCategory ??
      (await tx.category.create({
        data: { name },
      }));

    await tx.taskCategory.create({
      data: {
        taskId,
        categoryId: category.id,
      },
    });
  }
}

// タスク新規作成
export async function createTaskAction(projectId: number, data: TaskActionInput) {
  if (!Number.isInteger(projectId) || projectId <= 0) {
    throw new Error("不正なプロジェクトIDです。");
  }

  validateTaskInput(data);

  const status = normalizeStatus(data.status);
  const priority = normalizePriority(data.priority);
  const targetDate = parseOptionalDate(data.targetDate);
  const dueDate = parseOptionalDate(data.dueDate);
  const categoryNames = parseCategoryList(data);

  try {
    const createdTask = await prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          projectId,
          title: data.title.trim(),
          description: data.description?.trim() ? data.description.trim() : null,
          status,
          priority,
          targetDate,
          dueDate,
        },
      });

      await syncTaskCategories(tx, task.id, categoryNames);

      return tx.task.findUnique({
        where: { id: task.id },
        include: taskInclude,
      });
    });

    revalidatePath(`/project/${projectId}`);
    return { success: true, task: createdTask };
  } catch (error) {
    console.error("Failed to create task:", error);
    throw new Error("タスクの作成に失敗しました");
  }
}

// タスク更新
export async function updateTaskAction(
  projectId: number,
  taskId: number,
  data: TaskActionInput,
) {
  if (!Number.isInteger(projectId) || projectId <= 0) {
    throw new Error("不正なプロジェクトIDです。");
  }
  if (!Number.isInteger(taskId) || taskId <= 0) {
    throw new Error("不正なタスクIDです。");
  }

  validateTaskInput(data);

  const status = normalizeStatus(data.status);
  const priority = normalizePriority(data.priority);
  const targetDate = parseOptionalDate(data.targetDate);
  const dueDate = parseOptionalDate(data.dueDate);
  const categoryNames = parseCategoryList(data);

  try {
    const updatedTask = await prisma.$transaction(async (tx) => {
      const existingTask = await tx.task.findFirst({
        where: { id: taskId, projectId },
        select: { id: true },
      });
      if (!existingTask) {
        throw new Error(
          "指定されたプロジェクト内に該当タスクが見つかりません。",
        );
      }

      await tx.task.update({
        where: { id: taskId },
        data: {
          title: data.title.trim(),
          description: data.description?.trim() ? data.description.trim() : null,
          status,
          priority,
          targetDate,
          dueDate,
        },
      });

      await syncTaskCategories(tx, taskId, categoryNames);

      return tx.task.findUnique({
        where: { id: taskId },
        include: taskInclude,
      });
    });

    revalidatePath(`/project/${projectId}`);
    return { success: true, task: updatedTask };
  } catch (error) {
    console.error("Failed to update task:", error);
    throw new Error("タスクの更新に失敗しました");
  }
}

// タスク削除
export async function deleteTaskAction(projectId: number, taskId: number) {
  if (!Number.isInteger(projectId) || projectId <= 0) {
    throw new Error("不正なプロジェクトIDです。");
  }
  if (!Number.isInteger(taskId) || taskId <= 0) {
    throw new Error("不正なタスクIDです。");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const existingTask = await tx.task.findFirst({
        where: { id: taskId, projectId },
        select: { id: true },
      });
      if (!existingTask) {
        throw new Error(
          "指定されたプロジェクト内に該当タスクが見つかりません。",
        );
      }

      await tx.taskCategory.deleteMany({
        where: { taskId },
      });
      await tx.task.delete({
        where: { id: taskId },
      });
    });

    revalidatePath(`/project/${projectId}`);
    return { success: true };
  } catch (error) {
    console.error("Failed to delete task:", error);
    throw new Error("タスクの削除に失敗しました");
  }
}