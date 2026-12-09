---
base: d7c5ca1a6767004c3fc62c3db0f44443ab941caf
audited-base: d7c5ca1a6767004c3fc62c3db0f44443ab941caf
audited-head: 31767aa1d9f2c7348f0f2aa5e763759180e71c88
implementation: 31767aa1d9f2c7348f0f2aa5e763759180e71c88
head: 31767aa1d9f2c7348f0f2aa5e763759180e71c88
reviewers: 4 read-only subagents (correctness, security, tests, ticket-fit) on Claude Fable 5.2, effort high
harness: claude-code
session: 24f31849-2321-4251-85cb-b55478d4c914
fixed-in: HEAD
anchors: review-commit
ticket: victorrentea/petclinic#37
---

## Fixed

### Owner admins could not list vets, so the picker stayed empty
- file: petclinic-backend/src/main/java/victor/training/petclinic/rest/VetRestController.java:49
- source: security, ticket-fit, correctness reviewers
- severity: medium
- observation: `GET /api/vets` required VET_ADMIN, while the visit screens run as OWNER_ADMIN; with security on, the 403 was swallowed to `[]` and only "-- none --" was offered.
- fix: `listVets` also admits OWNER_ADMIN.

### update_changesVet read the vet back from the session, not the table
- file: petclinic-backend/src/test/java/victor/training/petclinic/rest/VisitTest.java:295
- source: tests reviewer
- severity: medium
- observation: The class-level test transaction shares one persistence context, so a vet change that never reaches `vet_id` would still pass.
- fix: flush and clear the EntityManager before reading the visit back.

## Ignored

### Owner's phone number logged at INFO on every booking
- file: petclinic-backend/src/main/java/victor/training/petclinic/rest/OwnerRestController.java:198
- source: security reviewer
- severity: medium
- observation: Every booking writes the owner's telephone into the logs.
- why: The human decided this exact log line, Q&A.md:15.

### Clearing the vet has no test
- file: petclinic-backend/src/main/java/victor/training/petclinic/rest/VisitRestController.java:88
- source: tests, ticket-fit reviewers
- severity: low
- observation: A guard skipping null `vetId` on PUT would keep the old vet with every test green.
- why: The human chose to skip this test, Q&A.md:12.

### A PUT without vetId clears the visit's vet
- file: petclinic-backend/src/main/java/victor/training/petclinic/rest/VisitRestController.java:88
- source: security, correctness, ticket-fit reviewers
- severity: low
- observation: An old client PUTting only date and description silently removes the vet.
- why: PUT replaces every field; the ticket asks that clearing persist as empty.

### Deleting a vet erases them from their past visits
- file: petclinic-backend/src/main/resources/db/migration/V4__visit_vet.sql:4
- source: security, ticket-fit, correctness, tests reviewers
- severity: low
- observation: `ON DELETE SET NULL` turns every visit of a deleted vet into "none", untested.
- why: Ticket: a missing vet must never be an error; blocking vet deletion is worse.

### MCP list_visits and create_visit ignore the vet
- file: petclinic-backend/src/main/java/victor/training/petclinic/mcp/PetClinicMcp.java:124
- source: ticket-fit reviewer
- severity: low
- observation: The chatbot's visit view carries no vet, and its booking cannot pick one.
- why: Ticket scopes display to the owner's page and the all-visits screen.

### Stale vetId 404 is swallowed by the frontend as success
- file: petclinic-backend/src/main/java/victor/training/petclinic/repository/VetRepository.java:20
- source: correctness reviewer
- severity: low
- observation: Saving with a vet deleted meanwhile returns 404, `catchError` returns the visit, the UI navigates away.
- why: Pre-existing: every service call's error handler swallows failures the same way.

### Unknown vetId 404 is untested
- file: petclinic-backend/src/main/java/victor/training/petclinic/repository/VetRepository.java:20
- source: tests reviewer
- severity: low
- observation: No test asserts the 404, nor that nothing is saved.
- why: Q&A.md:12 fixed the test list; the lookup is one `orElseThrow`.

### Owner page vet column asserted nowhere
- file: petclinic-frontend/src/app/visits/visit-list/visit-list.component.html:13
- source: tests, ticket-fit reviewers
- severity: low
- observation: The visit-list spec uses CUSTOM_ELEMENTS_SCHEMA; removing the cell fails nothing.
- why: The cell is the same `app-visit-vet` the visits-page spec pins.

### Form specs never check the submitted vetId
- file: petclinic-frontend/src/app/visits/visit-form/visit-form.component.spec.ts:65
- source: tests reviewer
- severity: low
- observation: Dropping `valueKey="id"` would submit an object, and the specs would still pass.
- why: The backend tests pin the vetId contract; the binding is one attribute.

### Vet names exposed to a role denied the vet list
- file: petclinic-backend/src/main/java/victor/training/petclinic/mapper/VisitMapper.java:51
- source: security reviewer
- severity: info
- observation: OWNER_ADMIN read vet names via visits while `/api/vets` refused them.
- why: Moot after the fix at VetRestController.java:49; owner admins may list vets.

## Assumptions

### Vet loaded LAZY, no join fetch on the visit queries
- file: petclinic-backend/src/main/java/victor/training/petclinic/domain/Visit.java:31
- source: human
- confidence: 1.0
- why: The human decided LAZY with the visit queries left as they are, Q&A.md:9.

### Combo on New Visit, plain select on Edit Visit
- file: petclinic-frontend/src/app/visits/visit-form/visit-form.component.html:31
- source: human
- confidence: 1.0
- why: The human decided the combo for booking and a plain select for editing, Q&A.md:6.

### A visit without a vet reads "none"
- file: petclinic-frontend/src/app/visits/visit-vet/visit-vet.component.ts:11
- why: Mirrors the "-- none --" choice of Q&A.md:6; the ticket only rules out "Unknown" and blank. A label like "No vet" would serve equally.
- alternative: "No vet assigned" or an em dash.
- confidence: 0.6

### The combo on New Visit also offers "-- none --"
- file: petclinic-frontend/src/app/visits/visit-form/visit-form.component.html:37
- why: The ticket makes the vet optional at booking and the combo needs a null entry for that; Q&A.md:6 names the label only for Edit.
- alternative: An empty first entry without a label.
- confidence: 0.8

### POST /api/visits honours vetId too, not only the UI's booking endpoint
- file: petclinic-backend/src/main/java/victor/training/petclinic/rest/VisitRestController.java:78
- why: VisitDto now carries vetId, and silently dropping it on POST would surprise a caller. Nothing in the UI uses this endpoint, so nobody asked.
- alternative: Leave POST /api/visits untouched.
- confidence: 0.7

### Demo seed keeps every visit without a vet
- file: petclinic-backend/src/main/resources/db/migration/V4__visit_vet.sql:4
- why: The ticket says visits created before this change get no vet; the seed is freely editable, so demo vets would show the feature better.
- alternative: Assign vets to a few seeded visits.
- confidence: 0.5
