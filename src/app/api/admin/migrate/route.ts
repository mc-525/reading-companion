import { NextResponse } from "next/server"
import { runMigration } from "@/lib/db-migrate"
import { isDatabaseAvailable } from "@/lib/db"

export async function GET() {
  if (!isDatabaseAvailable()) {
    return NextResponse.json({
      success: false,
      error: "sql.js 未安装。请运行 npm install sql.js",
    }, { status: 500 })
  }

  const report = await runMigration()

  const totalMigrated =
    report.reading.migrated +
    report.books.migrated +
    report.emotions.migrated +
    report.reflections.migrated

  return NextResponse.json({
    success: true,
    message: `迁移完成：共迁移 ${totalMigrated} 条记录`,
    report,
  })
}
