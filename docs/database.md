# SIGURA database

## Overview

PostgreSQL/PostGIS and Prisma/client 5.22.0 back the application. Compose uses `imresamu/postgis:16-3.5-alpine`; integration CI uses `postgis/postgis:16-3.5`. Contracts are [schema.prisma](../prisma/schema.prisma), [migrations](../prisma/migrations/), [setup-postgis](../scripts/setup-postgis.ts) and spatial adapters. The schema defines 20 models; Prisma Json uses PostgreSQL JSONB.

Geometry is Prisma `Unsupported`: Area/AreaStage/PolygonFeature are MultiPolygon SRID 4326; Submission/Attachment are Point SRID 4326. Prisma tracks these columns without typed geometry read/write APIs, so PostGIS SQL remains necessary.

## Entity relationship diagram

```mermaid
erDiagram
  User ||--o{ ProjectMember : anggota
  Project ||--o{ ProjectMember : scope
  Project ||--o{ Form : memiliki
  Form ||--o{ FormVersion : publish
  FormVersion ||--o{ Submission : pin
  Project ||--o{ Submission : kegiatan
  User ||--o{ Assignment : petugas
  Form ||--o{ Assignment : penugasan
  Submission ||--o{ Attachment : foto
  Submission ||--o{ StatusLog : audit
  WilkerstatVersion ||--o{ Area : snapshot
  WilkerstatVersion ||--o{ WilkerstatImportBatch : registry
  WilkerstatImportBatch ||--o{ WilkerstatSourceFile : sumber
  WilkerstatImportBatch ||--o{ WilkerstatMasterRow : baris
  WilkerstatImportBatch ||--o{ WilkerstatPolygonFeature : geometri
  WilkerstatVersion ||--o{ WilkerstatAreaStage : staging
  WilkerstatVersion ||--o{ ThematicDataset : pin
  ThematicDataset ||--o{ ThematicRow : isi
```

`Assignment.areaCode`, `Submission.areaCode/areaVersionCode`, `ThematicRow.areaCode` and `AreaCorrespondence` are scalar code references, not all Prisma FKs to Area. Queries must preserve version and level.

## Tables

All models use String CUID primary keys and Prisma model table names.

| Model | Content and important unique constraints |
|---|---|
| User | Accounts, password hash, Role, isActive; unique email and nip |
| WilkerstatVersion | Unique code, year/semester, VersionStatus, legacy |
| Area | Area snapshot and two geometries; unique versionId+level+code |
| WilkerstatAreaStage | Import staging; unique importId+level+code |
| WilkerstatImportBatch | Dataset/scope, code hash, JSONB stats, importer and superseded time |
| WilkerstatSourceFile | Source metadata/SHA-256/bytes; bytes may be null after superseding while audit remains |
| WilkerstatMasterRow | Code, hierarchy and JSONB source data; unique batchId+code |
| WilkerstatPolygonFeature | Layer/code/properties/geometry; unique batchId+layer+code |
| AreaCorrespondence | Code/version pair and CorrespondenceType |
| ThematicDataset | Name, versionId, level and JSONB columns |
| ThematicRow | JSONB data; unique datasetId+areaCode |
| ApiClient | Stores unique key hashes and active state. The GIS endpoints described here check the user session. |
| Project | Unique slug, status, period and settings |
| ProjectMember | ProjectRole; unique userId+projectId |
| Form | JSONB geoConfig/modes; unique projectId+slug, isActive |
| FormVersion | JSONB schema/uiSchema/builderConfig; unique formId+version, immutable |
| Submission | Pinned project/formVersion, JSONB data, geometry/status/mode, optional submitter; unique submitter+clientSubmissionId |
| Attachment | Submission, URL, JSONB EXIF, order and Point |
| StatusLog | From/to status, actor, note and time; submission audit |
| Assignment | User/form/areaCode; unique combination |

FormVersion restricts deletion of Form. Attachment and StatusLog cascade with Submission; ProjectMember cascades with Project, and registry batch children cascade. Cascades do not override immutable-data obligations.

## Enums

| Enum | Values |
|---|---|
| Role | ADMIN, ENUMERATOR, SUPERVISOR |
| AreaLevel | PROVINSI, KABUPATEN, KECAMATAN, DESA, SLS, SUB_SLS |
| VersionStatus | DRAFT, ACTIVE, ARCHIVED, CANCELLED |
| WilkerstatDataset | MFD, MSUBSLS, MBS_BS2020, MBS_BS2010, HIRARKI_SLS, POLYGON |
| WilkerstatPolygonLayer | SUB_SLS, BS_2020, BS_2010 |
| CorrespondenceType | SPLIT, MERGE, RENAME, UNCHANGED, NEW, DELETED |
| ProjectStatus | DRAFT, ACTIVE, CLOSED, ARCHIVED |
| ProjectRole | MANAGER, REVIEWER, VIEWER |
| SubmissionStatus | DRAFT, PENDING, APPROVED, REJECTED, REVISION |
| SubmissionMode | ENUMERATOR, SELF |


2010/2020 census blocks are not AreaLevel; codes can collide and are stored by batch/layer.

## Indexing strategy

- Area indexes version+level and version+parent; uniqueness includes level.
- Submission indexes project+status, formVersion, areaCode and submitter for review/export.
- Registry indexes version+dataset+scope+supersededAt; partial unique `wilkerstat_batch_current_slot` allows one current batch per slot.
- MasterRow is unique by batch+code and indexed by batch/hierarchy; PolygonFeature is unique by batch+layer+code.
- GIST covers Area geometries, Submission, Attachment, AreaStage and PolygonFeature; GIN covers Submission.data.
- Idempotency SQL adds unique submittedById+clientSubmissionId. NULL submitter on public submissions does not provide enumerator-outbox deduplication.

Partial unique and GIST indexes come from migration/setup SQL and are runtime contracts, not optional optimization.

## Migrations

| Actual path | Purpose |
|---|---|
| `20251209101702_add_desa_to_sls_boundary/migration.sql` | V1 SLSBoundary history, not a V2 baseline |
| `20260719000000_submission_idempotency_v1_retirement/migration.sql` | Idempotency fields/unique key without V1 drops |
| `20260725000000_wilkerstat_master_registry/migration.sql` | Registry, source/master/polygon/staging, legacy version and current-slot index |
| `fix_category_enum.sql`, `migrate_to_kbli_category.sql` | Historical V1 category SQL, not V2 runtime sequence |

The web entrypoint checks for the `Submission` table. If it is absent, the entrypoint applies [the V2 baseline](../prisma/bootstrap/baseline.sql) and runs PostGIS setup before executing the two July SQL files. It uses `prisma db execute --schema=prisma/schema.prisma --file=...`, preferring `DIRECT_DATABASE_URL` and falling back to `DATABASE_URL`. Existence checks permit controlled replay. Registry SQL also replaces guarded legacy enums and indexes. A new database still needs approved area master data to pass deployment readiness.

For changes, review additive schema/SQL, generate client, validate on disposable PostGIS and update tests/runbooks. Never run `prisma db push` in production; `bun run db:push` is development-only schema synchronization.

## Seeding

`bun run db:seed` creates test accounts from `prisma/test-accounts.ts` and rejects production, nonlocal hosts and DB names outside `sigura`, `*_dev`, `*_test`. `bun run create:admin` uses environment settings. `bun run seed:bps-users` without environment creates five synthetic enumerators with test password `Test1234!` and rejects production; `BPS_USERNAMES_FILE` outside the repo and `BPS_USER_PASSWORD` of at least 12 characters instead create `<username>@bps.go.id` accounts. Real rosters are not tracked. The web entrypoint seeds BPS users only when the file exists and logs failure without stopping; workflow also creates a missing admin. Account seeding does not create operational area masters: GIS import/release is separate.

## Data access rules

Published FormVersion and `Submission.formVersionId` cannot be edited or retargeted. Validate against original schema and derive authoritative metadata server-side. Apply project RBAC, assignment and version scope to area queries; never mix operational area snapshots with historical registry batches.

Reimport creates a batch and supersedes the old one, retaining audit metadata/hashes; old source bytes can be retired under the contract. Readiness derives from slots, hashes and manifest, not a manual boolean. Deployment requires an ACTIVE Wilkerstat version with Area rows. Web spatial SQL lives under `src/infrastructure/database/repositories/spatial`; parameterize by default and restrict Unsafe to reviewed tooling/DDL with controlled input.

## Migration notes

The web entrypoint runs 20260719 then 20260725 SQL. Do not invent migration files. V1 retirement is a separate operator action requiring a restore-tested backup, maintenance window and explicit confirmation; see [operations](operations.md#rollback). Documentation changes do not run drops, seeds, backfills or migrations.
