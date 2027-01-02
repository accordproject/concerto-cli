# Agent Guidelines for Concerto CLI

Guidelines for AI coding agents, the people using them, and reviewers, human or agent,
working on concerto-cli. Read [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md)
as well. [DEVELOPERS.md](DEVELOPERS.md) and `contrib-notes/` describe the Concerto
monorepo this CLI came from (lerna, Travis, karma): ignore their build instructions here.

This is the one file of instructions for agents in this repo: add new guidance here.

## What this repo is

The `concerto` command line, published to npm as `@accordproject/concerto-cli`. It is a
single package in plain JavaScript (CommonJS, no build step), for Node.js. It does
little work of its own: each command reads files, calls one of the Concerto libraries,
and prints or writes the result.

| Path | What it is |
| --- | --- |
| `index.js` | The `bin` entry point. Defines every command and its flags with yargs, calls `Commands`, and prints the result |
| `lib/commands.js` | The `Commands` class: one static method per command, plus helpers such as `resolveFilePaths()` (glob expansion) |
| `test/cli.js` | The Mocha suite. It calls `Commands` directly, not the `concerto` binary |
| `test/models/`, `test/data/` | Models, JSON, decorator command sets and vocabularies used by the tests |
| `scripts/tag.js` | Picks the npm dist-tag for a release: `unstable` for a prerelease version, otherwise `latest` |

The commands, with the method in `lib/commands.js` and the library it wraps:

| Command | Method | Wraps |
| --- | --- | --- |
| `validate` | `validate()` | `ModelLoader` and the serializer in `concerto-core` |
| `compile` | `compile()` | `CodeGen.formats` in `concerto-codegen`; `--metamodel` adds `concerto-metamodel` |
| `get` | `get()` | `ModelLoader` in `concerto-core`, to download external models |
| `parse` | `parse()` | `Parser` and `External` in `concerto-cto`, `MetaModelUtil` in `concerto-metamodel` |
| `print` | `print()` | `Printer` in `concerto-cto` |
| `version <release>` | `version()` | `semver`; rewrites model files and their imports in place |
| `compare` | `compare()` | `Compare` in `concerto-analysis` |
| `infer` | `inferConcertoSchema()` | the JSON Schema and OpenAPI visitors in `concerto-codegen` |
| `generate <mode>` | `generate()` | `concerto-core` and `randexp`, for sample or empty instances |
| `decorate` | `decorate()` | `DecoratorManager` in `concerto-core`, `VocabularyManager` in `concerto-vocabulary` |
| `extract-decorators` | `extractDecorators()` | `DecoratorManager` in `concerto-core` |
| `convert-dcs` | `convertDcs()` | `DecoratorManager.jsonToYaml()` and `yamlToJson()` in `concerto-core` |
| `lint` | `lintModel()` | `lintModel()` in `concerto-linter` |

`Logger` and `FileWriter` come from `concerto-util`. The user documentation is the
[CLI reference](https://concerto.accordproject.org/docs/tools/ref-concerto-cli) on the
Concerto website, not this repo.

**Most changes track the upstream packages.** Parsing, validation, code generation,
comparison, decorators and linting all live in
[concerto](https://github.com/accordproject/concerto) or
[concerto-codegen](https://github.com/accordproject/concerto-codegen). Fix a wrong result
there, then update the dependency here. A new `compile` target, for example, comes from
`concerto-codegen` with no change to this repo.

## Who depends on it

Other Accord Project repos run this CLI, among them
[apap](https://github.com/accordproject/apap),
[concerto-conformance](https://github.com/accordproject/concerto-conformance) and
[cicero-template-library](https://github.com/accordproject/cicero-template-library), as
do users' own scripts. The command names, flags, defaults, output formats and where files
are written are a public interface. Don't rename or remove a flag, change a default, or
change what a command prints outside a major release. Add a new flag instead, with the
old behaviour as its default.

## Development

- **Install with `npm ci`.** There is no build: `npm run build --if-present` in CI does
  nothing.
- **Try a command** with `node index.js <command> ...` from the repo root.
- **The network matters.** Several tests load models that import from
  `models.accordproject.org` (`test/models/dom.cto`), and the `#get` test downloads one.
  Without access to that host, expect those tests to fail, and say so in the PR.
- **Tests run on Windows, macOS and Linux** in CI. Build paths with `path`, and keep glob
  handling working with Windows separators (`resolveFilePaths()` passes
  `windowsPathsNoEscape`).
- **Put logic in `lib/commands.js`,** not `index.js`. Only `lib/` is measured for
  coverage, and the tests don't run `index.js`. Keep `index.js` to flag definitions,
  printing and error logging.
- **Style:** `npm run lint` checks 4-space indents, single quotes, semicolons, `curly`,
  `eqeqeq`, `no-var` and `'use strict'`. ESLint also requires a JSDoc comment on every
  function, class and method, and `npm test` runs `jsdoc --pedantic` over `lib/` and
  `index.js`, so keep the `@param` and `@returns` tags accurate.
- **No formatting-only changes** to code you aren't otherwise changing.

## Before you open a pull request

1. **Run `npm test`.** It runs, in order: ESLint, `lockfile-lint`, `syncpack lint`, the
   licence-header check, JSDoc, then Mocha under nyc. CI does the same after `npm ci`, then
   `npm run coverage`, on Node 22.x and 24.x on Ubuntu, Windows and macOS.
2. **Keep coverage at 100%.** nyc fails the run if statements, branches, functions or
   lines in `lib/` drop below 100%. Add a test in `test/cli.js` for every new branch,
   including the error paths.
3. **Add a test that fails without your change,** not only for the case in the issue.
   Write test output to a temporary directory with `tmp-promise`, as the existing tests
   do, and restore any `sinon` stubs.
4. **Search open and merged PRs and issues first.** If one already covers the same change,
   say how yours differs, or help there instead.
5. **Say what you ran** in the PR description: the commands and the number of passing
   tests.

## Changing a command

- **Keep the interface stable** (see [Who depends on it](#who-depends-on-it)). A new flag
  goes in `index.js` with a `describe`, a `type` and a default that keeps today's
  behaviour, and is passed through to `Commands` in an `options` object.
- **Errors mostly don't change the exit code.** Most commands catch the error, log it with
  `Logger.error`, and exit 0. `compare` exits 1 when the overall result is `error`, and
  yargs exits 1 on bad arguments. Scripts may depend on either, so changing an exit code
  is a behaviour change: say so in the PR.
- **Accept globs where other commands do.** Model file arguments go through
  `resolveFilePaths()`, except in `version`, which expands globs in `index.js`.
- **Don't add output to commands whose output is data.** `parse`, `print`, `generate`,
  `infer`, `decorate`, `lint --json` and `convert-dcs` print results that callers redirect
  into files or pipe into other tools. Extra lines break them; put progress messages
  behind `--verbose`.
- **Update the CLI reference** on the Concerto website when you add or change a flag, or
  say in the PR that it needs updating.

## Dependencies

- **The `@accordproject/concerto-*` packages use caret ranges;** every other dependency,
  dev or runtime, is pinned to an exact version. `.syncpackrc.json` enforces this, and
  `npm run lint:deps:fix` corrects it.
- **Move the Concerto packages together.** `concerto-core`, `-cto`, `-util`, `-analysis`,
  `-linter` and `-vocabulary` share a major version; `concerto-codegen` and
  `concerto-metamodel` have their own. Update them in one PR, with the lockfile, and run
  the whole suite: most updates here are of this kind (#93, #102, #108).
- **The lockfile may only point at the npm registry over HTTPS.** `lockfile-lint` checks
  this. Don't hand-edit `package-lock.json`; change dependencies with `npm install`.
- **Keep updates small and explain them.** Don't run `npm audit fix` across the repo.
  Say why each new dependency is needed.

## Releases

- **Only a published GitHub release publishes to npm.** Publishing a release runs
  `.github/workflows/publish.yml`, which sets the package version to the release's tag,
  publishes to npm with npm trusted publishing (no npm token in the repo), and opens a PR,
  `chore(actions): publish vX.Y.Z to npm`, that records the new version in `package.json`
  and `package-lock.json`. Merging to `main` publishes nothing.
- **Tags start with `v`** and are a valid semantic version (`v4.2.0`). `scripts/tag.js`
  publishes a prerelease version under the `unstable` dist-tag and any other under
  `latest`.
- **Don't change `version` in a PR.** The publish workflow's PR does that.
- **The CLI's version is its own.** It does not follow Concerto's: version 4.2.0 moved to
  Concerto 5 (#108). A breaking change to the CLI's interface needs a new major version,
  and a `!` in the commit type.

## Commits and pull requests

- Commit messages and PR titles use the
  [Accord Project format](https://github.com/accordproject/techdocs/blob/main/DEVELOPERS.md#commit-message-format):
  `type(scope): description`, for example `feat(linter): add lint command` or
  `chore(deps): ...`. Use the command name as the scope for a change to one command.
- Every commit needs a DCO sign-off (`git commit --signoff`) whose name and email match
  the commit author.
- Keep each PR to one change, link the issue it closes, and fill in the
  [pull request template](.github/pull_request_template.md).
- New source files start with the Apache 2.0 header in [HEADER](HEADER), as the existing
  ones do. The licence check covers only `lib/` and fails without it there.
- Say in the PR if an AI tool helped, and check its output yourself, as the AI usage
  policy in [techdocs](https://github.com/accordproject/techdocs) asks.

## Reviewing

For reviewers, human or agent:

1. **Read the existing reviews, and look for other PRs on the same issue,** before
   reviewing the code. A maintainer's request that isn't addressed at the current head
   matters more than a new finding.
2. **Ask whether the change belongs here.** A fix to parsing, validation, generated code,
   comparison, decorators or lint rules belongs in concerto or concerto-codegen. This repo
   should only pass options through and present results.
3. **Check the public interface.** Flag any renamed or removed command or flag, changed
   default, changed output format or file name, or changed exit code. Outside a major
   release, each needs a compatible alternative.
4. **For a dependency update,** check that the Concerto packages move together, that the
   lockfile changed with `package.json`, and that the ranges follow `.syncpackrc.json`.
5. **Check that a test covers the change and fails without it,** and that coverage of
   `lib/` stays at 100%. Logic added to `index.js` is untested.
6. **Flag behaviour changes for the release notes:** new flags, changed output and new
   errors.
7. Check the usual items: cross-platform paths, unexplained dependencies, licence headers,
   JSDoc, DCO sign-off, that `version` is unchanged, and that the PR is one change.
