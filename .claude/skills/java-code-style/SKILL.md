---
name: java-code-style
description: Java code style for the petclinic backend and notification-service. Read before writing, editing or reviewing any .java file — line length, method size, dependency injection, @Transactional, REST exception handling, validation, equals/hashCode/toString.
---

# Java Code Style

- Keep <= 120 chars / line
- Keep methods under 30 lines
- Use constructor injection in src/main, `@Autowired` only in tests
- Use `@Transactional` only when strictly necessary to wrap 2+ DB updates
- Global REST exception handling is done via `@RestControllerAdvice`
- Apply `@Validated` on every `@RequestBody`
- Write `equals`/`hashCode`/`toString` to a class only if it actually needs it
