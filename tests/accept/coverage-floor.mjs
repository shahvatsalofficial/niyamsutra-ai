// The coverage floor passes covered code, fails uncovered code, and is never lowered.
import { ok, done, planted } from './_lib.mjs';
import { folder, tool } from './_fixture.mjs';
import { FLOOR } from '../../tools/check-coverage.mjs';

const make = (call) => folder({
  'lib.mjs': 'export function a(x) {\n  return x;\n}\nexport function b(x) {\n  const y = x + 1;\n  const z = y * 2;\n  return z;\n}\nexport function c(x) {\n  const y = x - 1;\n  return y;\n}\n',
  't.mjs': `import * as l from './lib.mjs';\n${call}\n`,
});
const good = make('l.a(1); l.b(1); l.c(1);'), bad = make('');
ok(tool('check-coverage.mjs', planted ? bad : good, 't.mjs').status === 0, 'covered code passes');
ok(tool('check-coverage.mjs', bad, 't.mjs').status === 1, 'uncovered code fails');
ok(FLOOR.lines >= 48 && FLOOR.branches >= 74 && FLOOR.functions >= 37, 'the floor was not lowered');
done('coverage-floor');
