import { NextResponse } from "next/server";
import dbConnect from "@/utils/db";
import { getTimeLogsHandler } from "@/app/api/tasks/timelog/route";
import { requireTaskAccess } from "@/lib/server-auth";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const taskId = searchParams.get("taskId") || searchParams.get("id");

    const access = await requireTaskAccess(req, String(taskId || ""));
    if (access.errorResponse) return access.errorResponse;

    await dbConnect();
    return await getTimeLogsHandler(String(taskId));
  } catch (error) {
    console.error("Timer logs API error:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while fetching time logs.",
      },
      { status: 500 }
    );
  }
}
