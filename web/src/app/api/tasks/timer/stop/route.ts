import { NextResponse } from "next/server";
import dbConnect from "@/utils/db";
import { stopTimeLogHandler } from "@/app/api/tasks/timelog/route";
import { requireTaskAccess } from "@/lib/server-auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const access = await requireTaskAccess(req, String(body?.taskId || ""));
    if (access.errorResponse) return access.errorResponse;

    await dbConnect();
    return await stopTimeLogHandler({
      ...body,
      userId: access.user.id || body.userId,
    });
  } catch (error) {
    console.error("Timer stop API error:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while stopping timer.",
      },
      { status: 500 }
    );
  }
}
