// =============================================
// 文字文件文本提取工具
// 支持：txt / md / csv / doc / docx / pdf
// =============================================

const FILE_ATTACHMENT_SEPARATOR = "\n\n[附件文件内容]:\n";

export { FILE_ATTACHMENT_SEPARATOR };

/** 格式化文件大小显示 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** 从文件名推断类型标签 */
export function getFileTypeLabel(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    txt: "TXT",
    md: "Markdown",
    csv: "CSV",
    doc: "Word",
    docx: "Word",
    pdf: "PDF",
  };
  return map[ext] ?? ext.toUpperCase();
}

/** 提取文件纯文本内容，返回字符串；失败时抛出 Error */
export async function extractText(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  // ── TXT / MD / CSV：直接读文本 ──
  if (["txt", "md", "csv"].includes(ext)) {
    return await file.text();
  }

  // ── DOC / DOCX：用 mammoth ──
  if (["doc", "docx"].includes(ext)) {
    const mammoth = await import("mammoth");
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    if (!result.value?.trim()) throw new Error("Word 文档内容为空或无法提取");
    return result.value;
  }

  // ── PDF：用 pdfjs-dist ──
  if (ext === "pdf") {
    const pdfjsLib = await import("pdfjs-dist");

    // 使用 CDN worker，避免 Next.js 打包 worker 文件的问题
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    const pageTexts: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
      pageTexts.push(pageText);
    }

    const fullText = pageTexts.join("\n\n").trim();
    if (!fullText) throw new Error("PDF 内容为空或为扫描件（无法提取文字）");
    return fullText;
  }

  throw new Error(`不支持的文件类型：.${ext}`);
}
