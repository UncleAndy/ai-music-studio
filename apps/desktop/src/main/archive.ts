// Helpers for unpacked archives (no Electron here, so the unit tests can load this file).
import { readdirSync, rmSync } from 'fs'
import { join } from 'path'

/** remove the folders of an unpacked zip that match one of the patterns (paths relative to the install folder, 2 levels deep).
 *  JC-303's zip also holds an LV2 folder with a .dll and a standalone .exe: the plugin search must only see the VST3. */
export function dropFolders(root: string, patterns: RegExp[]): void {
  const walk = (dir: string, rel: string, depth: number): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name
      if (patterns.some((p) => p.test(r))) { rmSync(join(dir, e.name), { recursive: true, force: true }); continue }
      if (e.isDirectory() && depth < 2) walk(join(dir, e.name), r, depth + 1)
    }
  }
  try { walk(root, '', 0) } catch { /* nothing to remove */ }
}
