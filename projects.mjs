// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Shared by scan.mjs and install.mjs: find the projects inside a folder that holds several.
import fs from 'node:fs';
import path from 'node:path';

export const MANIFEST = /^(package\.json|pom\.xml|build\.gradle(\.kts)?|settings\.gradle(\.kts)?|go\.mod|Cargo\.toml|composer\.json|pyproject\.toml|requirements\.txt|setup\.py|Pipfile|Gemfile|pubspec\.yaml|Package\.swift|mix\.exs|deno\.jsonc?|CMakeLists\.txt|Makefile|.*\.sln|.*\.csproj|.*\.fsproj|.*\.vbproj|main\.tf)$/;
export const SKIP = /^(node_modules|dist|build|out|target|vendor|coverage|__pycache__|bin|obj|venv|Pods|ready|\.git|\.niyamsutra)$/;
export const isKit = (d) => { try { return fs.existsSync(path.join(d, 'install.mjs')) && fs.existsSync(path.join(d, 'payload', 'VERSION')); } catch { return false; } };
export const isProject = (d) => { if (isKit(d)) return false;  try { return fs.existsSync(path.join(d, '.git')) || fs.readdirSync(d).some((n) => MANIFEST.test(n)); } catch { return false; } };
// A project is not searched further (its own sub-folders belong to it).
export function findProjects(root, depth = 2) {
  const out = [];
  const walk = (d, lvl) => {
    let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!e.isDirectory() || e.isSymbolicLink() || SKIP.test(e.name) || e.name.startsWith('.')) continue;
      const p = path.join(d, e.name);
      if (isKit(p)) continue; // a copy of the kit is never one of your projects
      if (isProject(p)) out.push(p);
      else if (lvl < depth) walk(p, lvl + 1);
    }
  };
  walk(root, 1);
  return out;
}
