---
applyTo: "**/*.java"
---

# Java Code Style

- Keep methods under 30 lines.
- Use constructor injection in `src/main`; use `@Autowired` only in tests.
- Use `@Transactional` only when strictly necessary to wrap 2+ database updates.
- Handle global REST exceptions with `@RestControllerAdvice`.
- Apply `@Validated` to every `@RequestBody`.
- Add `equals`, `hashCode`, or `toString` only when a class actually needs them.
