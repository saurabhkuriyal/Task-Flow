import { getAuthUser } from '@/lib/auth';
import { saveAuthCode } from '@/lib/db';
import crypto from 'crypto';
import { redirect } from 'next/navigation';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const p = await searchParams;
  if (p.client_id !== process.env.CHATGPT_CLIENT_ID ||
      p.redirect_uri !== process.env.CHATGPT_REDIRECT_URI ||
      //p.resource !== process.env.MCP_RESOURCE ||
      !p.code_challenge || p.code_challenge_method !== 'S256')
    return <p>Invalid OAuth request</p>;

  if (!(await getAuthUser()))
    redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${new URLSearchParams(p)}`)}`);

  async function approve() {
    'use server';
    const user = await getAuthUser();
    if (!user) redirect('/login');
    const code = crypto.randomBytes(32).toString('hex');
    await saveAuthCode({
      code, userId: user.id, codeChallenge: p.code_challenge,
      redirectUri: p.redirect_uri, expiresAt: Date.now() + 300_000,
    });
    const url = new URL(p.redirect_uri);
    url.searchParams.set('code', code);
    if (p.state) url.searchParams.set('state', p.state);
    url.searchParams.set('iss', process.env.APP_URL!);
    redirect(url.toString());
  }

  return <form action={approve}><button>Allow ChatGPT</button></form>;
}
