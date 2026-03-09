import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const CHATS_FILE = path.join(DATA_DIR, "chats.json");
const BACKUPS_DIR = path.join(process.cwd(), "backups");

/** 确保目录存在 */
async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

/** 生成时间戳字符串 YYYY-MM-DD-HH-mm-ss */
function timestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("-");
}

/** 读取 chats.json，失败返回 null */
async function readChats(): Promise<object | null> {
  try {
    const raw = await fs.readFile(CHATS_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** 把当前 chats.json 备份到 backups/ */
async function backupCurrent(): Promise<string | null> {
  try {
    await ensureDir(BACKUPS_DIR);
    const current = await readChats();
    if (!current) return null;
    const filename = `chats-${timestamp()}.json`;
    const dest = path.join(BACKUPS_DIR, filename);
    await fs.writeFile(dest, JSON.stringify(current, null, 2), "utf-8");
    return filename;
  } catch (err) {
    console.error("[storage] backup failed:", err);
    return null;
  }
}

// ── GET：读取 chats.json ──────────────────────────────
export async function GET() {
  // Vercel 环境提示
  if (process.env.VERCEL) {
    return NextResponse.json({ vercel: true, chats: [] });
  }

  try {
    await ensureDir(DATA_DIR);
    const data = await readChats();

    if (!data) {
      // 文件不存在，初始化空文件
      await fs.writeFile(CHATS_FILE, JSON.stringify({ chats: [] }, null, 2), "utf-8");
      return NextResponse.json({ chats: [] });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[storage] GET failed:", err);
    return NextResponse.json({ chats: [] });
  }
}

// ── POST：先备份，再覆盖写入新数据 ───────────────────
export async function POST(req: NextRequest) {
  if (process.env.VERCEL) {
    return NextResponse.json({ vercel: true, ok: false });
  }

  try {
    const body = await req.json();
    const { chats } = body;

    await ensureDir(DATA_DIR);
    await ensureDir(BACKUPS_DIR);

    // 先备份当前文件
    const backupName = await backupCurrent();

    // 覆盖写入新数据
    await fs.writeFile(
      CHATS_FILE,
      JSON.stringify({ chats }, null, 2),
      "utf-8"
    );

    return NextResponse.json({ ok: true, backupName });
  } catch (err) {
    console.error("[storage] POST failed:", err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}

// ── PUT：仅手动备份，不写新数据 ──────────────────────
export async function PUT() {
  if (process.env.VERCEL) {
    return NextResponse.json({ vercel: true, ok: false });
  }

  try {
    await ensureDir(BACKUPS_DIR);
    const filename = await backupCurrent();
    if (!filename) {
      return NextResponse.json({ ok: false, error: "当前无数据可备份" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, filename });
  } catch (err) {
    console.error("[storage] PUT failed:", err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}

// ── PATCH：从指定备份文件恢复 ────────────────────────
export async function PATCH(req: NextRequest) {
  if (process.env.VERCEL) {
    return NextResponse.json({ vercel: true, ok: false });
  }

  try {
    const body = await req.json();
    const { filename } = body as { filename: string };

    if (!filename || filename.includes("..") || filename.includes("/")) {
      return NextResponse.json({ ok: false, error: "非法文件名" }, { status: 400 });
    }

    const src = path.join(BACKUPS_DIR, filename);
    const raw = await fs.readFile(src, "utf-8");
    const data = JSON.parse(raw);

    await ensureDir(DATA_DIR);
    await fs.writeFile(CHATS_FILE, JSON.stringify(data, null, 2), "utf-8");

    return NextResponse.json({ ok: true, chats: data.chats ?? [] });
  } catch (err) {
    console.error("[storage] PATCH failed:", err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
