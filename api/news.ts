import { handleNewsCollection } from '../src/server/newsCore';

export default async function handler(req: Parameters<typeof handleNewsCollection>[0], res: Parameters<typeof handleNewsCollection>[1]) {
  await handleNewsCollection(req, res);
}
