---
name: java-code-style
description: Petclinic's Java code style rules. Use before writing, editing or reviewing any .java file in this repo (petclinic-backend, notification-service, petclinic-commons).
---

# Java Code Style

- Keep <= 120 characters / line
- Keep methods under 30 lines
- Use constructor injection in src/main, `@Autowired` only in tests
- Use `@Transactional` only when strictly necessary to wrap 2+ DB updates
- Global REST exception handling is done via `@RestControllerAdvice`
- Apply `@Validated` on every `@RequestBody`
- Write `equals`/`hashCode`/`toString` to a class only if it actually needs it
