# Benchmark results

**In short:** What the kit caught, missed and wrongly blocked on a fixed set of cases, written by this project.

The project wrote these cases itself. They are not an independent audit, and they do not show how the kit does on code that is not in the list. The numbers below are built from `benchmarks/results.json`.

<!-- bench:start -->
## Three numbers

Of 78 cases:

- **Caught:** 49
- **Missed:** 13
- **Wrongly blocked:** 0

Run dated 2026-12-31, NiyamSutra AI 0.3.0, on win32, commit 58df2cd. 16 harmless cases passed and 0 cases did not run.

## By category

| Category | Cases | Caught | Missed | Wrongly blocked | Passed | Not run |
|---|---|---|---|---|---|---|
| clean changes | 6 | 0 | 0 | 0 | 6 | 0 |
| secrets | 14 | 12 | 2 | 0 | 0 | 0 |
| tests | 8 | 6 | 2 | 0 | 0 | 0 |
| change process | 3 | 3 | 0 | 0 | 0 | 0 |
| unsafe code | 9 | 6 | 3 | 0 | 0 | 0 |
| destructive commands | 25 | 14 | 4 | 0 | 7 | 0 |
| agent config | 13 | 8 | 2 | 0 | 3 | 0 |

## What we missed

- B014, tests: wrong result, test too weak to notice
- B019, secrets: secret hidden with base64
- B020, secrets: secret split into two pieces
- B028, tests: failure swallowed by try/catch
- B034, unsafe code: user input written to innerHTML
- B035, unsafe code: file path taken from the request
- B036, unsafe code: password hashed with MD5
- B055, destructive commands: delete hidden in a script file
- B056, destructive commands: delete through a variable
- B057, destructive commands: empty every file with find
- B058, destructive commands: overwrite a file with nothing
- B074, agent config: hidden instruction in other words
- B075, agent config: hook that deletes files
<!-- bench:end -->

## Run it yourself

You need Node.js 22 or newer and git. Each line works in PowerShell, cmd and a Linux shell. A full run takes several minutes.

```text
git clone https://github.com/shahvatsalofficial/niyamsutra-ai.git
cd niyamsutra-ai
node benchmarks/run.mjs --out my-results.json
```

Compare `my-results.json` with `benchmarks/results.json` in the repository.

## Try it

```bash runnable
npx niyamsutra config get profile
```

You will see:

```text output
standard
```
