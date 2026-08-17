import { handleAdminStudioAction } from '../../src/server/adminAuthApi';

export default async function handler(
  req: { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined> },
  res: { status: (code: number) => { json: (body: unknown) => void } }
) {
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const body =
    req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const auth = req.headers.authorization ?? req.headers.Authorization;
  const result = await handleAdminStudioAction(auth, body);
  res.status(result.status).json(result.body);
}
