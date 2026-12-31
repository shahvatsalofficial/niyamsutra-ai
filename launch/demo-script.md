# Draft: short demo script

Record in a throwaway repository. Use no real secrets.

1. Show the problem: an agent changes code and adds no test.
2. Run `npx niyamsutra scan` and read the next steps aloud.
3. Run `npx niyamsutra init --tools=claude`, then `git config core.hooksPath .githooks`.
4. Commit a code change without a test on a branch and run `npx niyamsutra gate`. Show the failure.
5. Add the test, commit, run the gate again and read the result as it is.
6. A person runs `npx niyamsutra approve code --reviewer "Your Name"` in their own terminal.
7. Close with the limits: not a sandbox, not a certification.
