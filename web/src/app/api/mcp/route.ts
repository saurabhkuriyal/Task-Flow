import { jwtVerify } from 'jose';
import { createMcpHandler, withMcpAuth } from 'mcp-handler';
import { z } from 'zod';

const handler = createMcpHandler((server) => {
  server.registerTool('whoami',
    { description: 'Show my user ID', inputSchema: z.object({}) },
    async (_args, ctx) => ({
      content: [{ type: 'text', text: String(ctx.http?.authInfo?.extra?.sub) }],
    }));
});

const auth = withMcpAuth(handler, async (_req, token) => {
  if (!token) return undefined;
  try {
    const { payload } = await jwtVerify(token,
      new TextEncoder().encode(process.env.MCP_TOKEN_SECRET),
      { issuer: process.env.APP_URL, audience: process.env.MCP_RESOURCE, algorithms: ['HS256'] });
    return { token, clientId: process.env.CHATGPT_CLIENT_ID!,
      scopes: String(payload.scope).split(' '), extra: { sub: payload.sub } };
  } catch { return undefined; }
}, { required: true, requiredScopes: ['read:profile'],
     resourceMetadataPath: '/.well-known/oauth-protected-resource' });

export { auth as GET, auth as POST };
