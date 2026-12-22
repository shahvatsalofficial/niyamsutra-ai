---
name: niyamsutra-diagram
description: Turn a plain-English description of a system or flow into a clear Mermaid diagram plus a reading guide. Use for architecture, sequence, state and data diagrams in docs and reviews.
---
# Diagram

1. Ask what the diagram is FOR (decision, onboarding, incident) and who reads it. One purpose per diagram.
2. Pick the type: flowchart (process), sequenceDiagram (who calls whom, in order), stateDiagram-v2 (lifecycle), erDiagram (data), C4-style flowchart with subgraphs (architecture).
3. Keep it to 15 nodes or fewer. Split big systems into several diagrams. Label every edge with the action or data. Use the real names from the code, not invented ones.
4. Write the Mermaid in a fenced block. Check the syntax by reading it back once; fix any line that would not parse (quotes around labels with special characters).
5. `node .niyamsutra/scripts/niyamsutra.mjs doc new --type diagram --level 1 --title "<subject>"` and paste the diagram under "Diagram" with a "How to read it" and "What it leaves out" (the honest part).
6. Do not draw what you have not verified in the code: mark guesses as dashed lines and say so.
