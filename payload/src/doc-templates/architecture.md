---
type: architecture
---
# {{title}}

## Context and goals
<FILL: problem, users, constraints, quality goals>

## System overview
<FILL: describe this diagram, then edit it>
```mermaid
flowchart TB
  U[<FILL user or external system>] --> S[<FILL this system>]
  S --> D[(<FILL data store>)]
```

## Main building blocks
<FILL: table: block | responsibility | technology>

## Key decisions
<FILL: bullet list, each linking an ADR or ticket>

## Component diagram {L2}
<FILL: describe this diagram, then edit it>
```mermaid
flowchart LR
  A[<FILL start>] --> B[<FILL step>] --> C[<FILL end>]
```

## Data flow {L2}
<FILL: describe this diagram, then edit it>
```mermaid
sequenceDiagram
  participant A as <FILL actor>
  participant B as <FILL system>
  A->>B: <FILL request>
  B-->>A: <FILL response>
```

## Technology stack {L2}
<FILL: languages, frameworks, databases, hosting with versions>

## Integrations {L2}
<FILL: external systems, protocols, owners>

## Security architecture {L2}
<FILL: trust boundaries, authentication, secrets, data protection>

## Deployment view {L2}
<FILL: environments, infrastructure, CI/CD>

## Quality attributes {L3}
<FILL: performance, scalability, availability, observability targets>

## Data architecture {L3}
<FILL: stores, ownership, retention, migrations>

## Cross-cutting concerns {L3}
<FILL: logging, error handling, configuration, feature flags>

## Risks and trade-offs {L3}
<FILL: what was accepted and why>

## Evolution and roadmap {L3}
<FILL: planned changes, deprecations>
