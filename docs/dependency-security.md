# Dependency security: found and fixed without a human

A vulnerable library should reach `main` patched without anyone opening a terminal. Three layers,
cheapest first, each catching what the one before cannot:

| layer | when | fixes | merges |
|---|---|---|---|
| **Dependabot security updates** (repo setting) | minutes after an advisory | a direct dependency with a patched version, any npm lockfile entry | itself, when CI is green |
| **Dependabot version updates** (`.github/dependabot.yml`) | Monday 09:00 UTC | minor/patch drift, grouped per ecosystem; majors ignored | itself, when CI is green |
| **Weekly security-autofix** (Claude, cloud scheduled task) | Monday 13:00 Europe/Bucharest | what Dependabot can't: Maven transitives (Tomcat, Spring, Jackson via the Boot parent), red Dependabot PRs | itself, when CI is green |

**How a PR merges itself.** CI's last job, `auto-merge`, runs after `build` passes on a push to a
`dependabot/*` branch, or to a `claude/*` branch whose open PR is titled `[security-autofix] …`. It
squash-merges the PR only if its head is still the commit CI tested, with `--admin`: the `main`
ruleset lets only admins update `main`, and `gh` uses that bypass only when asked. It merges **as Victor**, with
`AUTOMERGE_TOKEN`: a fine-grained token limited to this repo (contents, pull requests: read/write),
stored both as an Actions secret and as a Dependabot secret, since Dependabot runs see only the
latter. Two reasons it isn't `GITHUB_TOKEN`: the `main` ruleset lets no bot update `main` (GitHub
refuses the Actions app as a bypass actor on a personal repo), and a merge made with `GITHUB_TOKEN`
would not trigger CI on `main`. Without the secret, the job warns and leaves the PR open.

**Dependabot runs get no Actions secrets**, so SonarCloud is skipped for them; it runs again on
`main` after the merge.

**What stays manual:** a major upgrade (Angular 16 → 19+, Spring Boot 3 → 4). Both are
migrations: no bump fixes them, and the weekly run lists them in its PR instead of attempting them.

## Weekly security-autofix: the agent's instructions

The cloud scheduled task only says "follow docs/dependency-security.md". Change the steps here.

1. **Scan.** Install [osv-scanner](https://github.com/google/osv-scanner) (release binary). Run
   `mvn -q install -DskipTests` in `petclinic-commons` first: backend and notification-service depend
   on it and it is not in Maven Central. Scan every `pom.xml` and both `package-lock.json` (`petclinic-frontend`, `petclinic-test`). Where
   osv-scanner can't resolve a pom, scan a CycloneDX SBOM of it
   (`mvn org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeBom -DoutputFormat=json`). If api.osv.dev
   is unreachable, use `npm audit` and say so in the PR.
2. **Pick up red Dependabot PRs.** An open Dependabot PR whose CI failed: apply its bump on your
   branch and fix the build. Your merged PR supersedes it; Dependabot closes it.
3. **Fix, smallest step first.**
   - Spring Boot parent: latest patch of the *same minor* (`3.5.x`), in every pom that uses it
     (backend, notification-service, chatbot), kept identical. It fixes most Java findings at once.
   - Still vulnerable after that, via a Boot-managed library: override its version property
     (`tomcat.version`, `jackson-bom.version`, …) to the lowest fixed version of the same major.
   - Direct dependency: lowest fixed version, same major preferred.
   - npm: `npm audit fix` (never `--force`); a transitive with no fix through its parent goes in
     `overrides`, only if the fixed version is the same major.
   - Never a major of Spring Boot, Angular, or a test framework. List those under "needs
     migration" in the PR body.
4. **Prove it like CI does** (`.github/workflows/ci.yml` is the reference): commons install,
   `notification-service` tests, backend `mvn verify`, chatbot compile, frontend
   `npm ci && npm run test-headless && npm run build`. Revert any single bump that breaks the build
   and can't be fixed in a few lines; list it instead.
5. **Re-scan** and count findings per module, before vs after.
6. **Ship.** Nothing fixed → no PR, end with the counts. Otherwise one branch
   `claude/security-autofix-<date>`, one commit per module, one PR titled `[security-autofix] <date>: <N> vulnerabilities fixed`, body =
   before/after table, what was bumped, what needs migration. Open the PR right after pushing: CI's
   auto-merge looks for it when the build finishes.
