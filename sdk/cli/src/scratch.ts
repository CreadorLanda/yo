import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Where what is only for looking at goes, inside the project. The folder tells git by itself to leave it out. */
export function scratch(root: string, name: string): string {
  const dir = path.join(root, '.zwo');
  if (!existsSync(path.join(dir, '.gitignore'))) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, '.gitignore'), '*\n');
  }
  return path.join(dir, name);
}
