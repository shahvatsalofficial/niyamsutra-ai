---
type: flow
---
# {{title}}

## Goal of the flow
<FILL: what outcome the flow produces>

## Actors
<FILL: people and systems taking part>

## Flow diagram
<FILL: describe this diagram, then edit it>
```mermaid
flowchart LR
  A[<FILL start>] --> B[<FILL step>] --> C[<FILL end>]
```

## Steps in words
<FILL: numbered steps matching the diagram>

## Sequence diagram {L2}
<FILL: describe this diagram, then edit it>
```mermaid
sequenceDiagram
  participant A as <FILL actor>
  participant B as <FILL system>
  A->>B: <FILL request>
  B-->>A: <FILL response>
```

## Decision points and branches {L2}
<FILL: condition -> path>

## Data in and out per step {L2}
<FILL: table: step | input | output>

## Error and retry paths {L2}
<FILL: what happens when a step fails>

## State diagram {L3}
<FILL: describe this diagram, then edit it>
```mermaid
stateDiagram-v2
  [*] --> <FILL state>
  <FILL state> --> [*]
```

## Timing and SLAs {L3}
<FILL: expected durations, timeouts>

## Integrations touched {L3}
<FILL: systems, endpoints, owners>

## Monitoring signals {L3}
<FILL: logs, metrics, alerts that show the flow is healthy>
