import { handleNewsItem } from '../../src/server/newsCore';

export default async function handler(req: Parameters<typeof handleNewsItem>[0], res: Parameters<typeof handleNewsItem>[1]) {
  await handleNewsItem(req, res);
}
