import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/utils/db";
import { OrganizationModel } from "@/models/organization.model";
import { requireAuth } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (auth.errorResponse) return auth.errorResponse;

    await dbConnect();

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get("userId");

    if (
      requestedUserId &&
      requestedUserId !== "undefined" &&
      requestedUserId !== "null" &&
      requestedUserId !== auth.user.id
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You can only view your own organizations.",
        },
        { status: 403 }
      );
    }

    const userId = auth.user.id;
    const orConditions: Record<string, unknown>[] = [
      { ownerId: userId },
      { "members.memberId": userId },
      { "employees.empId": userId },
    ];
    if (mongoose.Types.ObjectId.isValid(userId)) {
      orConditions.push({ ownerId: new mongoose.Types.ObjectId(userId) });
    }
    const query: Record<string, unknown> = { $or: orConditions };

    const organizations = await OrganizationModel.find(query).sort({
      createdAt: -1,
    });
    return NextResponse.json(organizations, { status: 200 });
  } catch (error) {
    console.error("Fetch organizations error:", error);
    return NextResponse.json([], { status: 200 });
  }
}
