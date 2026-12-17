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

  const tasks = await prisma.task.findMany({
    where: {
      projectId: parsedId,
      ...(query
        ? {
            title: {
              contains: query,
            },
          }
        : {}),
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

  return (
    <TaskView project={project} tasks={tasks} initialSearchQuery={query} />
  );
}
