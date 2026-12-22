---
name: niyamsutra-migration
description: Write data/schema migration scripts safely - versioned, reversible or explicitly irreversible, tested, with a rollback note (3B).
---
# Data and schema migrations

1. Read `01-architecture.md` (database section) and the migration tool already used in the repo (Flyway, Liquibase, EF, Alembic, Prisma, Knex, Rails...). Use that tool and its naming; never hand-edit an applied migration.
2. Write the smallest migration: one concern, additive first (new column nullable, new table), backfill in a separate step, destructive change (drop/rename) only in a later release.
3. State reversibility: write the `down` step, or mark it irreversible and say why in the file header and the PR.
4. Large tables: batch the backfill, avoid long locks, note the expected duration and the safe time window.
5. Tests in the same PR: migrate up on a copy of the schema, assert data after, migrate down (if reversible), run the app's data-access tests. Include a negative case (existing bad data).
6. Add a rollback note to the PR and to `tech-design`/`impl-plan`: what to do if it fails halfway.
7. Never include real data or secrets. Run `niyamsutra gate`; ask the human to approve (`niyamsutra-hitl`).
