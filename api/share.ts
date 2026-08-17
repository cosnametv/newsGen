import { handleSharePreview } from '../src/server/sharePreview';

export default async function handler(
  req: Parameters<typeof handleSharePreview>[0],
  res: Parameters<typeof handleSharePreview>[1]
) {
  await handleSharePreview(req, res);
}
