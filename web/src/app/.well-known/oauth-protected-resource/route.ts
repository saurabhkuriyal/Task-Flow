import { protectedResourceHandler } from 'mcp-handler';

export const GET = protectedResourceHandler({
  authServerUrls: [process.env.APP_URL!],
  resourceUrl: process.env.MCP_RESOURCE!,
});
