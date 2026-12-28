import { OrganizationModel } from "@/models/organization.model";
import connectDB from "@/utils/db";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";

export const runtime = "nodejs";

const userId = process.env.ID;

function createServer(): McpServer {
  const server = new McpServer({ name: "task-flow", version: "1.0.0" });

  server.registerTool(
    "get_organization_for_user",
    {
      title: "Get organizations for the test user",
      description: "Look up organizations for the hardcoded user ID.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      try {
        // This example uses the ID above, so the tool takes no arguments.
        await connectDB();
        const organizations = await OrganizationModel.find({
          $or: [
            { ownerId: userId },
            { "members.memberId": userId },
            { "employees.empId": userId },
          ],
        }).sort({ createdAt: -1 }).lean();

        return {
          structuredContent: { result: organizations },
          content: [{ type: "text", text: JSON.stringify(organizations, null, 2) }],
        };
      } catch (error) {
        console.error("MCP organization lookup failed:", error);
        return {
          isError: true,
          content: [{ type: "text", text: "Unable to fetch organizations." }],
        };
      }
    },
  );

  return server;
}

// Next.js forwards requests at /api/mcp to the MCP SDK.
const handler = createMcpHandler(createServer);

function handleRequest(request: Request): Promise<Response> {
  return handler.fetch(request);
}

export { handleRequest as DELETE, handleRequest as GET, handleRequest as POST };

