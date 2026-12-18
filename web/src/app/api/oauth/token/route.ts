import { findAndDeleteAuthCode } from '@/lib/db';
import crypto from 'crypto';
import { SignJWT } from 'jose';

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const f = await req.formData();
  if (f.get('client_id') !== process.env.CHATGPT_CLIENT_ID ||
      f.get('client_secret') !== process.env.CHATGPT_CLIENT_SECRET)
    return fail('invalid_client', 401);
  if (f.get('grant_type') !== 'authorization_code') return fail('unsupported_grant_type');

  const rec = await findAndDeleteAuthCode(String(f.get('code')));
  const challenge = crypto.createHash('sha256')
    .update(String(f.get('code_verifier'))).digest('base64url');

  if (!rec || rec.expiresAt < Date.now() || rec.codeChallenge !== challenge ||
      rec.redirectUri !== f.get('redirect_uri') ||
      f.get('resource') !== process.env.MCP_RESOURCE)
    return fail('invalid_grant');

  const access_token = await new SignJWT({ scope: 'read:profile' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(rec.userId)
    .setIssuer(process.env.APP_URL!)
    .setAudience(process.env.MCP_RESOURCE!)
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(process.env.MCP_TOKEN_SECRET));

  return Response.json(
    { access_token, token_type: 'Bearer', expires_in: 3600, scope: 'read:profile' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}