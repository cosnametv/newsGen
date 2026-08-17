import { handleSharePreview } from '../src/server/sharePreview';

export const config = {
  runtime: 'nodejs',
  maxDuration: 15,
};

export default async function handler(
  req: Parameters<typeof handleSharePreview>[0],
  res: Parameters<typeof handleSharePreview>[1]
) {
  try {
    await handleSharePreview(req, res);
  } catch (err) {
    console.error('Share handler crashed:', err);
    if (!res.headersSent) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(
        '<!doctype html><html><head><meta charset="UTF-8" /><title>GenZ TV News</title></head><body></body></html>'
      );
    }
  }
}
