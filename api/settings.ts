import { handleSettings } from '../src/server/newsCore';

export default async function handler(req: Parameters<typeof handleSettings>[0], res: Parameters<typeof handleSettings>[1]) {
  await handleSettings(req, res);
}
