#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Entry point of the npm package (`npx niyamsutra`). Package commands run from the package folder; every other command is
// handed to the kit already installed in the current project (.niyamsutra), so the project's own version decides.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const VERSION = fs.readFileSync(path.join(PKG, 'payload', 'VERSION'), 'utf8').trim();

const HELP = `NiyamSutra AI ${VERSION} - agentic SDLC kit

Usage: npx niyamsutra <command> [options]

Start here (no install needed)
  scan [folder]                maturity report of any project (levels 1A to 3C)

Add it to a project
  init [folder] [--tools=claude,cursor] [--tracker=jira|redmine|none] [--profile=strict] [--light]
                               install .niyamsutra and the files for your AI tools
  one-click [folder] [--yes] [--dry-run]
                               guided setup: detect tools, install, review, scan
  uninstall [folder]           take the kit out again (a person only; files you edited stay)
  engine                       put this version's engine in your user folder (for projects without their own copy)
  upgrade [folder] [--yes]     bring an installed project to version ${VERSION}

Inside an installed project (runs that project's kit)
  gate | report | review | approve | doctor | setup | ...   (see: npx niyamsutra commands)

Other
  commands                     full command list
  version | --version          version of this package
  help | --help                this text

Docs: https://shahvatsalofficial.github.io/niyamsutra-ai/`;

/** Run a Node script with this Node, share the terminal, and return its exit code. */
function run(script, args, cwd = process.cwd()) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd, stdio: 'inherit' });
  if (r.error) {
    console.error('niyamsutra: ' + r.error.message);
    return 1;
  }
  return r.status ?? 1;
}

/** Nearest folder at or above `from` that has the kit installed, or '' when there is none. */
function installedProject(from) {
  for (let dir = path.resolve(from); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.niyamsutra', 'scripts', 'niyamsutra.mjs'))) return dir;
    if (path.dirname(dir) === dir) return '';
  }
}

function main(argv) {
  if (Number(process.versions.node.split('.')[0]) < 22) {
    console.error('niyamsutra: Node.js 22 or newer is required: https://nodejs.org');
    return 1;
  }
  const [cmd = 'help', ...rest] = argv;
  const wantsHelp = rest.includes('--help') || rest.includes('-h');
  if (wantsHelp && ['init', 'install', 'uninstall', 'scan', 'one-click', 'upgrade'].includes(cmd)) {
    console.log(HELP);
    return 0;
  }
  switch (cmd) {
    case 'help':
    case '--help':
    case '-h':
      console.log(HELP);
      return 0;
    case 'version':
    case '--version':
    case '-v':
      console.log(VERSION);
      return 0;
    case 'commands':
      return run(path.join(PKG, 'payload', 'scripts', 'niyamsutra.mjs'), ['help']);
    case 'init':
    case 'install':
      return run(path.join(PKG, 'install.mjs'), rest);
    case 'engine': { // the per-user copy that projects without their own engine run
      const dir = path.join(process.env.NIYAMSUTRA_ENGINES || path.join(os.homedir(), '.niyamsutra', 'engines'), VERSION);
      fs.cpSync(path.join(PKG, 'payload'), dir, { recursive: true });
      console.log(`NiyamSutra: engine ${VERSION} is ready in ${dir}`);
      return 0;
    }
    case 'uninstall':
      return run(path.join(PKG, 'payload', 'scripts', 'uninstall.mjs'), rest);
    case 'scan':
      return run(path.join(PKG, 'scan.mjs'), rest);
    case 'one-click':
      return run(path.join(PKG, 'one-click.mjs'), rest);
    default:
      break;
  }

  if (cmd === 'upgrade' && !rest.includes('--git') && !rest.includes('--kit')) {
    const dirArg = rest[0] && !rest[0].startsWith('--') ? rest[0] : '';
    const project = installedProject(dirArg || process.cwd());
    if (!project) {
      console.error('niyamsutra: no installed project here. Use: npx niyamsutra init <folder>');
      return 1;
    }
    const flags = dirArg ? rest.slice(1) : rest;
    return run(path.join(project, '.niyamsutra', 'scripts', 'niyamsutra.mjs'), ['upgrade', '--kit', PKG, ...flags], project);
  }

  const project = installedProject(process.cwd());
  if (!project) {
    const map = fs.readFileSync(path.join(PKG, 'payload', 'scripts', 'niyamsutra.mjs'), 'utf8').match(/const MAP = \{.*\}/)[0];
    if (cmd !== 'hook' && !new RegExp(`[{,]\\s*'?${cmd.replace(/[^\w-]/g, '?')}'?:`).test(map)) {
      console.error(`niyamsutra: unknown command "${cmd}". All commands: npx niyamsutra help`);
      return 1;
    }
    console.error(`niyamsutra: "${cmd}" needs a project with the kit installed. Run: npx niyamsutra init\nAll commands: npx niyamsutra help`);
    return 1;
  }
  return run(path.join(project, '.niyamsutra', 'scripts', 'niyamsutra.mjs'), argv);
}

process.exitCode = main(process.argv.slice(2));
