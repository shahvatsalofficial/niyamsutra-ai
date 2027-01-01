// A red main opens one issue; only a bot's merge gets a revert pull request; nothing is force pushed.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { run } from '../../tools/main-health.mjs';

const world = ({ gate = 'failure', issue = false, by = 'Bot', reverted = false }) => {
  const wrote = [];
  const cli = (args) => {
    const a = args.join(' ');
    if (a.startsWith('issue list')) return JSON.stringify(issue ? [{ number: 7, title: 'main is red' }] : []);
    if (a.endsWith('/commits/abc/pulls')) return JSON.stringify([{ number: 5, merge_commit_sha: 'abc' }]);
    if (a.endsWith('/pulls/5')) return JSON.stringify({ number: 5, node_id: 'PR_5', merged_by: { type: planted ? 'Bot' : by } });
    if (a.startsWith('pr list')) return JSON.stringify(reverted ? [{ headRefName: 'revert-5-x' }] : []);
    if (a.startsWith('api repos/')) return JSON.stringify({ workflow_runs: [] });
    wrote.push(a);
    return '';
  };
  return { steps: run(cli, { GATE: gate, REPO: 'o/r', SHA: 'abc', EVENT: 'push' }).join(), wrote };
};
ok(world({}).steps === 'open-issue,revert', 'a bot merge gets an issue and one revert pull request');
ok(world({ by: 'User' }).steps === 'open-issue', "a person's commit gets an issue only");
ok(world({ issue: true, reverted: true }).steps === '', 'a second failure opens nothing new');
ok(world({ issue: true, gate: 'success' }).steps === 'close-issue', 'green closes the issue');
ok(world({ gate: 'cancelled' }).steps === '', 'a cancelled gate changes nothing');
ok(!world({}).wrote.some((a) => /merge(?!_)|git push/.test(a)), 'nothing is merged or pushed');

const force = /\bpush\b[^\n]*(\s--force\b|\s-f\b|--force-with-lease|\s\+[\w/]+:)/;
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const forced = ['.github', 'tools', 'scripts'].flatMap(walk).filter((f) => fs.readFileSync(path.join(root, f), 'utf8').split('\n').some((l) => !l.includes("'guard', 'check'") && force.test(l))); // a guard sample only asks about the command
ok(!forced.length, 'no force push command in the scripts: ' + forced.join(', '));

const gate = fs.readFileSync(path.join(root, '.github/workflows/gate.yml'), 'utf8').replace(/\r/g, '');
ok(/\n {2}health:\n[\s\S]*needs: gate\n[\s\S]*github\.ref == 'refs\/heads\/main'[\s\S]*node tools\/main-health\.mjs/.test(gate), 'gate.yml runs it on main only');
docs('When main turns red', '13-ci-cd-and-releases');
done('main-health');
