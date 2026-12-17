import mongoose from "mongoose";
import { NextResponse } from "next/server";
import dbConnect from "@/utils/db";
import { OrganizationModel } from "@/models/organization.model";
import { StreamModel } from "@/models/stream.model";
import { TaskModel } from "@/models/tasks.model";
import UserModel from "@/models/auth.model";
import { requireAuth, type AuthUser } from "@/lib/auth";

function extractId(val: unknown): string {
  if (!val) return "";
  if (typeof val === "object" && val !== null && "_id" in val) {
    return String((val as { _id?: unknown })._id || "");
  }
  return String(val);
}

/**
 * Checks whether an authenticated user belongs to (owns or is a member/employee of) an organization.
 */
export async function userHasOrgAccess(
  userId: string,
  orgIdOrName: string
): Promise<boolean> {
  if (!userId || !orgIdOrName) return false;

  await dbConnect();

  const orgDoc = mongoose.Types.ObjectId.isValid(orgIdOrName)
    ? await OrganizationModel.findById(orgIdOrName)
        .select("_id ownerId members employees")
        .lean()
    : await OrganizationModel.findOne({
        $or: [
          { _id: orgIdOrName },
          { organizationName: decodeURIComponent(orgIdOrName) },
        ],
      })
        .select("_id ownerId members employees")
        .lean();

  if (orgDoc) {
    if (String(orgDoc.ownerId) === String(userId)) return true;

    if (
      Array.isArray(orgDoc.members) &&
      orgDoc.members.some((m) => extractId(m.memberId) === String(userId))
    ) {
      return true;
    }

    if (
      Array.isArray(orgDoc.employees) &&
      orgDoc.employees.some(
        (e) =>
          typeof e === "object" &&
          e !== null &&
          "empId" in e &&
          extractId((e as { empId?: unknown }).empId) === String(userId)
      )
    ) {
      return true;
    }
  }

  // Fallback check via UserModel references (organisations / createdOrganisations)
  if (mongoose.Types.ObjectId.isValid(userId)) {
    const userDoc = await UserModel.findById(userId)
      .select("organisations createdOrganisations")
      .lean();

    if (userDoc) {
      const targetOrgId = orgDoc ? String(orgDoc._id) : String(orgIdOrName);
      const inOrgs =
        Array.isArray(userDoc.organisations) &&
        userDoc.organisations.some(
          (o) => extractId(o.organisationId) === targetOrgId
        );
      const inCreated =
        Array.isArray(userDoc.createdOrganisations) &&
        userDoc.createdOrganisations.some(
          (o) => extractId(o.createdOrganisationId) === targetOrgId
        );

      if (inOrgs || inCreated) return true;
    }
  }

  return false;
}

/**
 * Resolves all organization IDs an authenticated user belongs to.
 */
export async function getUserOrganizationIds(
  userId: string
): Promise<string[]> {
  if (!userId) return [];
  await dbConnect();

  const orgIds = new Set<string>();
  const orConditions: Record<string, unknown>[] = [
    { ownerId: userId },
    { "members.memberId": userId },
    { "employees.empId": userId },
  ];
  if (mongoose.Types.ObjectId.isValid(userId)) {
    const oid = new mongoose.Types.ObjectId(userId);
    orConditions.push({ ownerId: oid }, { "members.memberId": oid });
  }

  const orgs = await OrganizationModel.find({ $or: orConditions })
    .select("_id")
    .lean();
  orgs.forEach((o) => orgIds.add(String(o._id)));

  if (mongoose.Types.ObjectId.isValid(userId)) {
    const userDoc = await UserModel.findById(userId)
      .select("organisations createdOrganisations")
      .lean();
    userDoc?.organisations?.forEach((o) => {
      const id = extractId(o.organisationId);
      if (id) orgIds.add(id);
    });
    userDoc?.createdOrganisations?.forEach((o) => {
      const id = extractId(o.createdOrganisationId);
      if (id) orgIds.add(id);
    });
  }

  return Array.from(orgIds);
}

/**
 * Enforces both authentication and organization membership on an API route.
 */
export async function requireOrgAccess(
  req: Request,
  orgId: string
): Promise<
  | { user: AuthUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth;

  if (!orgId) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Organization ID is required." },
        { status: 400 }
      ),
    };
  }

  const hasAccess = await userHasOrgAccess(auth.user.id, orgId);
  if (!hasAccess) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          message: "Forbidden. You do not have access to this organization.",
        },
        { status: 403 }
      ),
    };
  }

  return { user: auth.user };
}

/**
 * Checks whether an authenticated user belongs to a stream's organization.
 */
export async function userHasStreamAccess(
  userId: string,
  streamId: string
): Promise<boolean> {
  if (!userId || !streamId) return false;
  await dbConnect();

  const stream = mongoose.Types.ObjectId.isValid(streamId)
    ? await StreamModel.findById(streamId).select("organisationId").lean()
    : await StreamModel.findOne({ _id: streamId })
        .select("organisationId")
        .lean();

  if (!stream?.organisationId) return false;
  return userHasOrgAccess(userId, String(stream.organisationId));
}

/**
 * Enforces both authentication and task access (organization membership or owner/assignee fallback).
 */
export async function requireTaskAccess(
  req: Request,
  taskId: string
): Promise<
  | { user: AuthUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth;

  if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Valid Task ID is required." },
        { status: 400 }
      ),
    };
  }

  await dbConnect();
  const task = await TaskModel.findById(taskId)
    .select("orgId userId assignedId")
    .lean();

  if (!task) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Task not found." },
        { status: 404 }
      ),
    };
  }

  const taskOrgId = task.orgId ? String(task.orgId) : "";
  if (taskOrgId) {
    const hasAccess = await userHasOrgAccess(auth.user.id, taskOrgId);
    if (!hasAccess) {
      return {
        errorResponse: NextResponse.json(
          {
            success: false,
            message: "Forbidden: You do not have access to this task.",
          },
          { status: 403 }
        ),
      };
    }
    return { user: auth.user };
  }

  const isOwnerOrAssignee =
    String(task.userId || "") === auth.user.id ||
    String(task.assignedId || "") === auth.user.id;
  if (!isOwnerOrAssignee) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          message: "Forbidden: You do not have access to this task.",
        },
        { status: 403 }
      ),
    };
  }

  return { user: auth.user };
}
