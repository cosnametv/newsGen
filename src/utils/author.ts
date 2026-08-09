import { Author } from '../types';

/** Build a display author from the name chosen in Admin Studio. */
export function buildAuthorFromName(name: string, role = 'Staff Writer'): Author {
  const clean = (name || '').trim() || 'GenZ TV Editorial';
  const avatar =
    'https://ui-avatars.com/api/?name=' +
    encodeURIComponent(clean) +
    '&background=dc2626&color=fff&size=128&bold=true';

  return {
    name: clean,
    avatar,
    role,
  };
}

