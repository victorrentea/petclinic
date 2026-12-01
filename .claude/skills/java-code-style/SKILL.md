---
name: java-code-style
description: PetClinic's Java code style rules (line length, method size, injection, @Transactional, validation, exception handling, equals/hashCode). Use whenever writing, editing, refactoring or reviewing any Java code in this repo — petclinic-backend, notification-service, petclinic-commons, petclinic-database — before the first edit to a .java file.
---

# Java Code Style
- Keep <= 120 chars / line
- Keep methods under 30 lines
- Use constructor injection in src/main, `@Autowired` only in tests
- Use `@Transactional` only when strictly necessary to wrap 2+ DB updates
- Global REST exception handling is done via `@RestControllerAdvice`
- Apply `@Validated` on every `@RequestBody`
- Write `equals`/`hashCode`/`toString` to a class only if it actually needs it
