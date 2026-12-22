---
type: data-model
---
# {{title}}

## Overview
<FILL: what data the system owns>

## Entities
<FILL: table: entity | purpose | key fields>

## Entity relationship diagram {L2}
<FILL: describe this diagram, then edit it>
```mermaid
erDiagram
  <FILL ENTITY_A> ||--o{ <FILL ENTITY_B> : <FILL relationship>
```

## Relationships and constraints {L2}
<FILL: keys, uniqueness, nullability, indexes>

## Migrations {L2}
<FILL: how schema changes are made and rolled back>

## Data lifecycle and retention {L3}
<FILL: creation, archival, deletion>

## Personal data and security {L3}
<FILL: PII fields, masking, access>

## Performance notes {L3}
<FILL: heavy queries, indexes, partitioning>
