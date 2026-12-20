# SIGURA product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Administrators create activities, versioned JSON Schema forms and area assignments.
Enumerators collect data in the field through the mobile PWA, often with weak
signal or bright sunlight. Public respondents submit online without signing in.
Reviewers inspect submissions and status logs before the data is used.
Authenticated users access GIS functions through the web app. Privileged operations require an administrator.

## Product Purpose

SIGURA combines dynamic forms, geometry collection and versioned areas,
offline collection, review, dashboards, exports and thematic maps for a
statistical agency. Success means each submission is validated against the
correct form version and staff data remains safe when the network is unavailable.

## Positioning

The core model is Project → Form → immutable FormVersion → Submission, with
WilkerstatVersion → Area as the geographic context. Questionnaire changes and
area semesters do not replace the context of historical responses.

## Operating Context

The product is used internally by BPS North Kalimantan Province. Admins and
reviewers use sessions and activity scope; ProjectMember does not replace a
global role. Enumerators work from a user × form × area assignment, form
snapshot and area cache. The outbox processes only the active owner. Public
submission is a separate online flow, not an anonymous enumerator outbox.

## Capabilities and Constraints

Capabilities include dynamic forms/rjsf, JSON Schema validation, PostGIS
geometry, geotagged attachments, StatusLog audit, review queue, CSV/GeoJSON
exports, submission/thematic maps and the Wilkerstat import registry. Published
FormVersion records and submission pins are immutable. Historical import
batches preserve audit history; reimports supersede prior batches. Deployment
requires an ACTIVE area version with real Area rows. V1 HTTP 410 tombstones
remain retired. Legacy offline rows without identity are blocked and exportable.

## Brand Commitments

Keep the SIGURA name and a formal, decisive, trustworthy voice. Interface copy
is plain, functional and focused on statistical field work. The incumbent
navy/amber identity and procedural workspace character are recorded in
[DESIGN](DESIGN.md); this product context does not change the visual direction.

## Evidence on Hand

[README](README.md) records the features; [schema](prisma/schema.prisma) lists
the models; source and tests define versioning, offline and GIS contracts.
Icons are in `public`, and the layout uses the SIGURA name. Verified adoption
figures, SLAs, testimonials, pricing and production URL are not maintained;
the operator must provide them. Do not invent these facts.

## Product Principles

- Field work and data safety take priority over decoration.
- Offline/sync status and form versions must be clear to staff and reviewers.
- Historical versions remain readable; authoritative metadata comes from the server.
- Auth, assignment and public/enumerator modes remain separate boundaries.
- Trust comes from consistent procedures, validation and auditing.

## Accessibility & Inclusion

The minimum target is WCAG AA, with contrast for field conditions, ≥44px tap
targets for mobile enumerators and status indicators that do not rely on color
alone. These are product targets, not a claim that every component has passed
an accessibility audit; the default 36px button/input primitives need field-
specific adjustment.
