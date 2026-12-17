import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/utils/db";
import { TaskModel, type ITask } from "@/models/tasks.model";
import { autoCreateRecurringTask } from "@/utils/recurringTask";
import { requireAuth } from "@/lib/auth";
import {
  getUserOrganizationIds,
  requireTaskAccess,
  userHasOrgAccess,
  userHasStreamAccess,
} from "@/lib/server-auth";

async function runAutoCreateRecurring(
  req: Request,
  params: {
    taskId?: string | null;
    orgId?: string | null;
    streamId?: string | null;
    batchSuccessStatus: number;
  }
) {
  const { taskId, orgId, streamId, batchSuccessStatus } = params;

  // 1. Single Task Cloned on Demand
  if (taskId) {
    const access = await requireTaskAccess(req, String(taskId));
    if (access.errorResponse) return access.errorResponse;

    await dbConnect();
    const task = await TaskModel.findById(taskId);
    if (!task) {
      return NextResponse.json(
        { success: false, message: "Task not found." },
        { status: 404 }
      );
    }

    const newClonedTask = await autoCreateRecurringTask(task);

    return NextResponse.json(
      {
        success: true,
        message: "Recurring task cloned and created successfully.",
        task: newClonedTask,
      },
      { status: 201 }
    );
  }

  // 2. Batch Creation by Org / Stream for tasks with recurring: true
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  await dbConnect();

  const filter: Record<string, unknown> = {
    recurring: true,
  };

  if (orgId && orgId !== "undefined" && orgId !== "null") {
    const hasAccess = await userHasOrgAccess(auth.user.id, orgId);
    if (!hasAccess) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You do not have access to this organization.",
        },
        { status: 403 }
      );
    }
    if (mongoose.Types.ObjectId.isValid(orgId)) {
      filter.orgId = new mongoose.Types.ObjectId(orgId);
    }
  } else {
    const callerOrgIds = await getUserOrganizationIds(auth.user.id);
    const validObjIds = callerOrgIds
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    filter.orgId = { $in: [...callerOrgIds, ...validObjIds] };
  }

  if (streamId && streamId !== "undefined" && streamId !== "null") {
    const hasStreamAccess = await userHasStreamAccess(auth.user.id, streamId);
    if (!hasStreamAccess) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You do not have access to this stream.",
        },
        { status: 403 }
      );
    }
    if (mongoose.Types.ObjectId.isValid(streamId)) {
      filter.streamId = new mongoose.Types.ObjectId(streamId);
    }
  }

  const tasksToClone = await TaskModel.find(filter);

  if (tasksToClone.length === 0) {
    return NextResponse.json(
      {
        success: true,
        message: "No recurring tasks found matching criteria.",
        count: 0,
        tasks: [],
      },
      { status: 200 }
    );
  }

  const createdTasks: ITask[] = [];
  for (const t of tasksToClone) {
    const copy = await autoCreateRecurringTask(t);
    createdTasks.push(copy);
  }

  return NextResponse.json(
    {
      success: true,
      message: `Successfully auto-created ${createdTasks.length} recurring tasks.`,
      count: createdTasks.length,
      tasks: createdTasks,
    },
    { status: batchSuccessStatus }
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    return await runAutoCreateRecurring(req, {
      taskId: body?.taskId,
      orgId: body?.orgId,
      streamId: body?.streamId,
      batchSuccessStatus: 201,
    });
  } catch (error) {
    console.error("autoCreateRecurring API error:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while auto-creating recurring tasks.",
      },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    return await runAutoCreateRecurring(req, {
      taskId: searchParams.get("taskId"),
      orgId: searchParams.get("orgId"),
      streamId: searchParams.get("streamId"),
      batchSuccessStatus: 200,
    });
  } catch (error) {
    console.error("autoCreateRecurring GET error:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while processing recurring tasks.",
      },
      { status: 500 }
    );
  }
}
