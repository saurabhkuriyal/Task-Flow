import { NextResponse } from "next/server";

export function POST() {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.delete("token");
  return response;
}
