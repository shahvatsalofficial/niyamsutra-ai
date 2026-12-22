---
name: niyamsutra-canary
description: Watch a freshly deployed site for a few minutes - wrong status, errors, slow answers - and write a canary-report. Use right after every deploy.
---
# Canary

1. Ask for the URL and what "healthy" means (status 200? a text on the page?). Use the health URL from `deploy.healthUrl` if set.
2. Tell the person the request leaves the machine (an egress receipt is written). Get a yes for non-local URLs.
3. `node .niyamsutra/scripts/niyamsutra.mjs canary --url <url> --minutes 5 --interval 15 --max-ms 2000` (a remote URL needs the person's yes first; only after it, add `--yes`). Redirects to another site are not followed.
4. Read the result. PASS = keep. FAIL = show the failing checks and recommend rollback (the person decides).
5. `artifact new --type canary-report --title "Canary <release>"` and fill it from the printed result; keep the saved file `.niyamsutra/reports/canary-*.md` as evidence.
6. The probe only checks reachability and speed. It does not prove the feature works: say what you did not check.

## Also

Check more than the front page and more than the status code: `canary --url <url> --paths /,/login --contains "<text a working page always holds>"`. A page that answers 200 but lacks the text counts as failed.
