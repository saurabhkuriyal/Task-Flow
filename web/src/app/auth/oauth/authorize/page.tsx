import { ArrowRight, CheckCheck, CircleAlert, Link2, MessageSquare, UserRound } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import crypto from 'crypto';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ROUTES } from '@/constants/routes';
import { getAuthUser } from '@/lib/auth';
import { saveAuthCode } from '@/lib/db';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const p = await searchParams;
  if (p.client_id !== process.env.CHATGPT_CLIENT_ID ||
      p.redirect_uri !== process.env.CHATGPT_REDIRECT_URI ||
      //p.resource !== process.env.MCP_RESOURCE ||
      !p.code_challenge || p.code_challenge_method !== 'S256') {
    return (
      <main className="flex flex-1 items-center justify-center bg-muted/30 px-4 py-12">
        <Card className="w-full max-w-md gap-5 rounded-2xl p-6 shadow-sm sm:p-8">
          <CardHeader className="gap-3 px-0">
            <div className="grid size-11 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <CircleAlert aria-hidden="true" className="size-5" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Connection request is invalid</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Return to ChatGPT and start a new connection to TaskFlow.
            </p>
          </CardHeader>
          <CardContent className="px-0">
            <Link href={ROUTES.HOME} className={buttonVariants({ variant: 'outline', className: 'min-h-10 px-4' })}>
              Back to TaskFlow
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const account = await getAuthUser();
  if (!account)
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

  return (
    <main className="flex flex-1 items-center justify-center bg-linear-to-b from-muted/70 to-background px-4 py-10 sm:py-16">
      <Card className="w-full max-w-lg gap-6 rounded-2xl py-0 shadow-lg shadow-foreground/5">
        <CardHeader className="gap-4 px-5 pt-6 sm:px-8 sm:pt-8">
          <div aria-hidden="true" className="flex items-center gap-3">
            <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
              <CheckCheck className="size-6" />
            </div>
            <Link2 className="size-4 text-muted-foreground" />
            <div className="grid size-12 place-items-center rounded-2xl border bg-muted text-foreground">
              <MessageSquare className="size-5" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Connect ChatGPT to TaskFlow</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Review the TaskFlow account and permission before connecting.
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 px-5 pb-6 sm:px-8 sm:pb-8">
          <div className="flex items-start gap-3 rounded-xl border bg-muted/40 p-3.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg border bg-background text-muted-foreground">
              <UserRound aria-hidden="true" className="size-4" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-medium text-muted-foreground">Signed in as</p>
              <p className="wrap-anywhere font-medium">{account.name || account.email || 'TaskFlow account'}</p>
              {account.name && account.email && (
                <p className="wrap-anywhere text-xs text-muted-foreground">{account.email}</p>
              )}
            </div>
          </div>

          <section aria-labelledby="requested-access" className="space-y-2 border-t pt-5">
            <h2 id="requested-access" className="text-sm font-semibold">Requested access</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              ChatGPT can read your TaskFlow account ID. This permission is read-only.
            </p>
          </section>

          <form action={approve} className="grid gap-2.5 sm:grid-cols-[auto_1fr]">
            <Link href={ROUTES.WORKSPACES} className={buttonVariants({ variant: 'outline', className: 'min-h-11 px-4' })}>
              Back to TaskFlow
            </Link>
            <Button type="submit" className="min-h-11 px-4">
              Allow ChatGPT <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
