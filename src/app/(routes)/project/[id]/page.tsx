import { prisma } from "@/lib/prisma";
import React from "react";
import { notFound } from "next/navigation";
import TaskView from "./_components/task-view";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ q?: string; search?: string }>;
}


export default async function ProjectDetailPage({
  params,
  searchParams,
}: PageProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const projectId = resolvedParams.id;

  const parsedId = Number(projectId);
  if (isNaN(parsedId) || parsedId <= 0) {
    notFound();
  }

  const project = await prisma.project.findUnique({
    where: { id: parsedId },
  });

  if (!project) {
    notFound();
  }

  const query = (
    resolvedSearchParams?.q ??
    resolvedSearchParams?.search ??
    ""
  ).trim();

// 検索条件付きの取得とは別に、完了判定用にプロジェクト全件のタスクを取得
const allTasks = await prisma.task.findMany({
    where: {
      projectId: parsedId,
    },
    include: {
      taskCategories: {
        include: {
          category: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // 検索ワードがある場合は全件から絞り込み（DB側で絞り込みたい場合は query 有無で分岐してもOK）
  const tasks = query
    ? allTasks.filter((task) =>
        String(task.title ?? "").toLowerCase().includes(query.toLowerCase()),
      )
    : allTasks;

  return (
    <TaskView project={project} tasks={tasks} allTasks={allTasks} initialSearchQuery={query} />
  );
}
