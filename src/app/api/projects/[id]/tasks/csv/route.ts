import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * すべてのセルを "..." で囲み、内部の " は "" にエスケープする
 * （CSV数式インジェクション対策として先頭が危険な記号の場合は ' を付与）
 */
function quoteCsvCell(value: unknown): string {
    if (value === null || value === undefined) return '""';

    let str = value instanceof Date ? value.toISOString() : String(value);

    // CSV数式インジェクション対策（先頭が危険な記号の場合はシングルクォーテーションを付与）
    if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
    }

    return `"${str.replace(/"/g, '""')}"`;
}

/**
 * 中間テーブル taskCategories 経由でカテゴリ名を抽出し、複数ある場合は "|" 区切りで1セルにまとめる
 */
function formatCategoriesPipe(task: any): string {
    if (!Array.isArray(task?.taskCategories)) return "";

    const names: string[] = [];
    for (const tc of task.taskCategories) {
        const name = tc?.category?.name ?? tc?.name;
        if (typeof name === "string" && name.trim().length > 0) {
            names.push(name.trim());
        }
    }

    return Array.from(new Set(names)).join("|");
}

function formatDateOnly(value: unknown): string {
    if (!value) return "";
    const date = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(date.getTime())) return "";
    return date.toISOString().slice(0, 10);
}

/**
 * プロジェクト名をもとにファイル名を生成する（"_" 以降の接尾辞は付けない）
 */
function buildCsvFilename(projectId: number, projectName: string): string {
    const sanitizedTitle = projectName
        .trim()
        .replace(/[\\/:*?"<>|\r\n]+/g, "_");

    const safeBaseName = sanitizedTitle || `project-${projectId}`;
    return `${safeBaseName}.csv`;
}

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> },
) {
    const { id } = await context.params;
    const projectId = Number(id);

    if (!Number.isInteger(projectId) || projectId <= 0) {
        return NextResponse.json(
            { error: "不正なプロジェクトIDです。" },
            { status: 400 },
        );
    }

    // プロジェクト名を取得
    const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: { id: true, name: true },
    });

    if (!project) {
        return NextResponse.json(
            { error: "プロジェクトが見つかりません。" },
            { status: 404 },
        );
    }

    const searchParams = request.nextUrl.searchParams;
    const query = (
        searchParams.get("search") ??
        searchParams.get("q") ??
        ""
    ).trim();

    const tasks = await prisma.task.findMany({
        where: {
            projectId,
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
        orderBy: { id: "asc" },
    });

    // 1行目：ヘッダー行（全セルを "..." で囲む）
    const headers = [
        "ID",
        "タイトル",
        "説明",
        "ステータス",
        "優先度",
        "目標日",
        "期限日",
        "カテゴリ",
    ].map(quoteCsvCell);

    // 2行目以降：データ行（全セルを "..." で囲み、複数カテゴリは "|" 区切り）
    const rows = tasks.map((task: any) => {
        const categoryPipe = formatCategoriesPipe(task);
        const targetDateStr = formatDateOnly(task.targetDate);
        const dueDateStr = formatDateOnly(task.dueDate);

        return [
            quoteCsvCell(task.id),
            quoteCsvCell(task.title),
            quoteCsvCell(task.description ?? ""),
            quoteCsvCell(task.status),
            quoteCsvCell(task.priority),
            quoteCsvCell(targetDateStr),
            quoteCsvCell(dueDateStr),
            quoteCsvCell(categoryPipe),
        ].join(",");
    });

    const csvBody = [headers.join(","), ...rows].join("\r\n");
    // Excelでの文字化け防止のため UTF-8 BOM を付与
    const bom = "\uFEFF";
    const csvContent = bom + csvBody;

    const filename = buildCsvFilename(project.id, project.name);
    const encodedFilename = encodeURIComponent(filename);
    const asciiFallbackFilename = `project-${projectId}.csv`;

    return new NextResponse(csvContent, {
        status: 200,
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${asciiFallbackFilename}"; filename*=UTF-8''${encodedFilename}`,
            "Cache-Control": "no-store",
        },
    });
}