export function GET() {
  const base = process.env.APP_URL!;
  return Response.json({
    issuer: base,
    authorization_endpoint: `${base}/auth/oauth/authorize`,
    token_endpoint: `${base}/api/oauth/token`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['client_secret_post'],
    scopes_supported: ['read:profile'],
    authorization_response_iss_parameter_supported: true,
  });
}