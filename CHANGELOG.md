# Changelog

This file tracks notable changes to slop-check in the [Keep a
Changelog](https://keepachangelog.com/en/1.1.0/) format.

## [Unreleased]

### Added

- The Action accepts `comment: on-findings` to create a PR comment only when there are findings (#47).

- An unknown top-level key in `.slopcheckrc.json`, such as `maxscore` or `ignores`, now gives a
  warning, with a "Did you mean" hint when it is close to a real key
  ([#87](https://github.com/tisankanj/slop-check/issues/87)).
- A run that fails `--max-score` now says why, with a line such as
  `Score 25 is above the limit of 3.`, and the JSON report gets `maxScore` and `passed`.
- `debug-leftover` flags `println("here")` style calls in Java, Go, C#, Kotlin, Ruby, Rust and
  PHP, such as `System.out.println("here")` and `fmt.Printf("debug: %v\n", user)`
  ([#78](https://github.com/tisankanj/slop-check/issues/78)).

### Fixed

- `empty-catch` reads the first name in a Dart catch clause, so `catch (e, _) {}` is flagged
  again and `catch (_, stack) {}` is left alone.
- Long Action reports keep complete lines and show the severity counts and highest-priority
  findings first. The job log still has the full report (#95).
- `empty-catch` recognizes deliberate PHP names such as `$ignored` and `$_`, and C++ names
  after a qualified type such as `const std::exception& ignored` (#135).
- `empty-catch` no longer flags a catch whose name says the error is dropped on purpose: `_`,
  `_error`, `ignore` or `ignored`, including Java's `catch (IOException ignored)` and Kotlin's
  `catch (_: IOException)`. `catch (e) {}` is still flagged
  ([#74](https://github.com/tisankanj/slop-check/issues/74)).
- `debug-leftover`, `type-escape` and the other rules that skip tests now skip the pytest layouts
  (`tests.py`, `conftest.py`, `order_tests.py`), Cypress specs (`*.cy.ts`, a `cypress/` or `e2e/`
  folder) and manual mocks in `__mocks__/`, instead of checking them as production code
  ([#72](https://github.com/tisankanj/slop-check/issues/72)).
- A Python rethrow before a sibling exception handler no longer triggers `catch-rethrow` (#128).

- The GitHub Action exits 2 for invalid inputs and Git errors. A score above
  `max-score` still exits 1 ([#125](https://github.com/tisankanj/slop-check/issues/125)).

- In the GitHub Action, a broken `.slopcheckrc.json` now shows each config error as an
  `::error::` annotation in the run summary instead of only in the raw step log, and the
  README says which config problems only give a warning
  ([#120](https://github.com/tisankanj/slop-check/issues/120)).
- On a `push` event, a shallow checkout whose `before` commit is not in the clone now fails with
  the `fetch-depth: 0` hint instead of falling back to the default base and passing without
  checking anything. A force push on a full clone still falls back
  ([#89](https://github.com/tisankanj/slop-check/issues/89)).
- Ruby rescue and debug checks now cover Rakefiles, Gemfiles, `.rake`, `.gemspec` and `.ru` files.
  PHP debug checks now cover `.phtml` templates ([#114](https://github.com/tisankanj/slop-check/issues/114)).

- Branch mode falls back to another base when the remote's default branch was deleted or renamed
  ([#81](https://github.com/tisankanj/slop-check/issues/81)).
- The action documents its score limit fallback and reports where the active limit came from.
- The README pre-commit example sets a score limit so the hook can block commits.
- A closed stdout pipe, such as `slop-check --all | head -1`, now ends the run quietly with its
  normal exit code (1 if the score is above the limit) instead of a stack trace and exit 1
  ([#85](https://github.com/tisankanj/slop-check/issues/85)).
- The README explains that pre-commit hides a passing hook's output and shows where `verbose: true` goes.
- Read `.slopcheckrc.json` files saved with a UTF-8 byte order mark.
- The action fails with a clear message when `comment` or `annotations` is not `true` or `false`.
- The `placeholder-value` rule recognizes more API key and credential placeholder formats.
- `empty-catch` now flags empty Go error checks that assign `err` in the if statement, such as `if err := f(); err != nil {}` ([#69](https://github.com/tisankanj/slop-check/issues/69)).

## [1.3.0] - 2026-12-06

### Added

- `debug-leftover` flags Python `print(f"{x=}")` and `print` calls whose text says
  `debug`, `here`, `test` or `>>>`, such as `print("here")` and `print("debug:", user)`
  ([#57](https://github.com/tisankanj/slop-check/pull/57), [@hasan2733](https://github.com/hasan2733)).
- The Action has `findings` and `label` outputs next to `score`
  ([#64](https://github.com/tisankanj/slop-check/pull/64), [@kalongol](https://github.com/kalongol)).
- A repeatable `--ignore <glob>` flag skips matching paths on top of the config's `ignore` list
  ([#56](https://github.com/tisankanj/slop-check/pull/56), [@90053Ayush2007](https://github.com/90053Ayush2007)).
- A workflow adds the author of each merged pull request to the README contributors list, once.
- `debug-leftover` flags Rust `dbg!`, Ruby `binding.pry`, `binding.irb` and `byebug`, and PHP
  `var_dump`, `dd` and `dump`, each only in its own language
  ([#28](https://github.com/tisankanj/slop-check/pull/28), [@Tejaa11](https://github.com/Tejaa11)).
- `CHANGELOG.md` records every release ([#29](https://github.com/tisankanj/slop-check/pull/29),
  [@chenxiaokeng666-prog](https://github.com/chenxiaokeng666-prog)).
- A GitHub release workflow runs the tests on Node.js 26, publishes stable releases to npm with
  provenance, and advances the `v1` tag after publishing.

### Changed

- The npm package leaves out `action.yml`, `src/action.js` and `src/action-main.js`, the GitHub
  Action code the CLI never loads
  ([#66](https://github.com/tisankanj/slop-check/pull/66), [@AmmarBasha2011](https://github.com/AmmarBasha2011)).
- The README links to the Action's GitHub Marketplace listing, updates contributor credits, and
  invites readers to star the repository.
- The README explains how to run slop-check, documents supported languages and language-specific
  rules, and answers common questions.

### Fixed

- `--max-score` accepts only digits: an empty value, `0x1e` and `1e1` are rejected in
  both the CLI and the Action, with the existing "whole number from 0 to 100" error
  ([#58](https://github.com/tisankanj/slop-check/pull/58), [@hasan2733](https://github.com/hasan2733)).
- A change with at least one finding scores at least 1, so `--max-score 0` no longer passes a
  large change that has a finding ([#60](https://github.com/tisankanj/slop-check/pull/60), [@Dani-Google](https://github.com/Dani-Google)).
- Folder patterns such as `docs`, `docs/`, `./docs/**` and `/docs/**` in `ignore` match the
  folder ([#65](https://github.com/tisankanj/slop-check/pull/65), [@viditsharma1405](https://github.com/viditsharma1405)).
- `placeholder-code` reads JSX comments such as `{/* ... existing code ... */}`
  ([#61](https://github.com/tisankanj/slop-check/pull/61), [@s1reyash](https://github.com/s1reyash)).
- Files under a capitalized test folder such as Symfony's `Tests/` count as test code
  ([#63](https://github.com/tisankanj/slop-check/pull/63), [@kalongol](https://github.com/kalongol)).
- The Action turns the PR comment off for `comment: False` and `comment: FALSE`, not
  just `comment: false`, so `comment` and `annotations` are read the same way
  ([#59](https://github.com/tisankanj/slop-check/pull/59), [@hasan2733](https://github.com/hasan2733)).
- The CLI rejects a base ref supplied with `--staged` or `--all` and exits with code 2
  ([#27](https://github.com/tisankanj/slop-check/pull/27),
  [@rishav-raj-genx](https://github.com/rishav-raj-genx)).
- Tests remove their temporary repositories during teardown
  ([#26](https://github.com/tisankanj/slop-check/pull/26),
  [@chenxiaokeng666-prog](https://github.com/chenxiaokeng666-prog)).

## [1.2.0] - 2026-12-06

### Added

- Added a pre-commit hook. Use `rev: v1.2.0` in `.pre-commit-config.yaml`
  ([#20](https://github.com/tisankanj/slop-check/pull/20),
  [@Prakash-codeMaker](https://github.com/Prakash-codeMaker)).

### Fixed

- The GitHub Action follows GitHub's pagination links to find its report on pull requests with more
  than 100 comments ([#6](https://github.com/tisankanj/slop-check/pull/6),
  [@flipcyde101](https://github.com/flipcyde101)).
- The Action updates only its own marked comment, preserving comments that quote the report
  ([#19](https://github.com/tisankanj/slop-check/pull/19),
  [@flipcyde101](https://github.com/flipcyde101)).
- The Action limits each GitHub API request to ten seconds
  ([#18](https://github.com/tisankanj/slop-check/pull/18), [@kr-subh](https://github.com/kr-subh)).
- Unexpected CLI failures keep their stack trace and exit with code 2
  ([#17](https://github.com/tisankanj/slop-check/pull/17),
  [@haseemajaz](https://github.com/haseemajaz)).

Workflows using `tisankanj/slop-check@v1` picked up this release automatically.

## [1.1.0] - 2026-11-30

### Added

- `empty-catch` detects empty `if err != nil` blocks in Go and leaves error returns and blocks with
  `else` alone ([#5](https://github.com/tisankanj/slop-check/pull/5)).
- `empty-catch` detects empty Ruby `rescue` blocks that omit the exception class or catch
  `StandardError` or `Exception`. Specific exception classes, rescues with comments, and inline
  `rescue nil` stay quiet ([#7](https://github.com/tisankanj/slop-check/pull/7)).
- The GitHub Action annotates up to ten findings per step on the pull request diff, starting with
  the highest weights. Set `annotations: false` to turn off annotations
  ([#8](https://github.com/tisankanj/slop-check/pull/8)).

Workflows using `tisankanj/slop-check@v1` picked up this release automatically.

Thanks to [@flipcyde101](https://github.com/flipcyde101), the project's first outside contributor,
for all three changes.

## [1.0.0] - 2026-11-19

### Added

- Released the `slop-check` CLI to scan lines added by a branch for AI leftovers and score the
  change from 0 to 100. The first release had 14 rules, with 12 enabled by default, tuned against
  Express, Requests, Cobra, and Ky.
- Added a GitHub Action that writes a job summary, keeps one pull request comment up to date, and
  can fail the check when the score exceeds `max-score`.
- Included `--all` and `--staged` scan modes, `--json` and `--badge` output, `.slopcheckrc.json`
  configuration, and `slop-check-ignore` comments.
- Published the dependency-free CLI as `@tisankan/slop-check` for Node.js 20 or later.

[Unreleased]: https://github.com/tisankanj/slop-check/compare/v1.3.0...main
[1.3.0]: https://github.com/tisankanj/slop-check/releases/tag/v1.3.0
[1.2.0]: https://github.com/tisankanj/slop-check/releases/tag/v1.2.0
[1.1.0]: https://github.com/tisankanj/slop-check/releases/tag/v1.1.0
[1.0.0]: https://github.com/tisankanj/slop-check/releases/tag/v1.0.0
