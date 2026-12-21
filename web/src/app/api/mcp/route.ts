import { jwtVerify } from 'jose';
import { createMcpHandler, withMcpAuth } from 'mcp-handler';
import { z } from 'zod';

// Register the tools that an MCP client can discover and call.
const mcpHandler = createMcpHandler((server) => {
  server.registerTool(
    'whoami',
    {
      description: 'Show my user ID',
      inputSchema: z.object({}),
    },
    async (_args, context) => {
      // This tool takes no arguments. Read the user ID from the verified token.
      const userId = context.http?.authInfo?.extra?.sub;

      return {
        content: [{ type: 'text', text: String(userId) }],
      };
    },
  );
});

const authenticatedMcpHandler = withMcpAuth(
  mcpHandler,
  async (_request, token) => {
    if (!token) {
      return undefined;
    }

    try {
      // Check that the token was issued by this app for this MCP endpoint.
      const signingKey = new TextEncoder().encode(process.env.MCP_TOKEN_SECRET);
      const { payload } = await jwtVerify(token, signingKey, {
        issuer: process.env.APP_URL,
        audience: process.env.MCP_RESOURCE,
        algorithms: ['HS256'],
      });

      // Scopes are permission names. The token's subject (sub) is the user ID.
      return {
        token,
        clientId: process.env.CHATGPT_CLIENT_ID!,
        scopes: String(payload.scope).split(' '),
        extra: { sub: payload.sub },
      };
    } catch {
      // Returning undefined tells the wrapper that authentication failed.
      return undefined;
    }
  },
  {
    required: true,
    requiredScopes: ['read:profile'],
    // Clients use this path to discover the endpoint's OAuth configuration.
    resourceMetadataPath: '/.well-known/oauth-protected-resource',
  },
);

// Next.js uses this handler for GET and POST requests to /api/mcp.
export { authenticatedMcpHandler as GET, authenticatedMcpHandler as POST };
