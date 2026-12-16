# Contributing

Read [AGENTS.md](AGENTS.md) first: it holds the rules for every contributor,
human or AI agent.

## Releases

Releases are automated with [release-please](https://github.com/googleapis/release-please):

1. Every squash-merged PR on `main` is a Conventional Commit.
2. release-please keeps a **Release PR** open with the next version and the
   changelog.
3. Merging the Release PR tags `vX.Y.Z`, creates the GitHub release and
   publishes the package to npm from `.github/workflows/release.yml`.

Versioning while on `0.x`:

- `fix:` and `feat:` bump the patch version (`0.1.0` → `0.1.1`).
- A breaking change (`feat!:` or a `BREAKING CHANGE:` footer in the PR
  description) bumps the minor version (`0.1.0` → `0.2.0`).
- To force a version, add a `Release-As: 0.1.0` footer to the PR description.

From `1.0.0`, standard semver applies: breaking changes bump the major version.

## npm publishing setup (maintainers, once)

Publishing uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers)
(OIDC), so no npm token is stored in GitHub. It requires the package to exist
on npm first:

1. Publish the first version by hand from a clean `main` checkout:
   `pnpm install && pnpm build && npm publish --access public`.
2. On npmjs.com, open the package settings → **Trusted publishing** → GitHub
   Actions, with organization `cigalis`, repository `hydralis` and workflow
   `release.yml`. **Tick "allow npm publish"**: by default only staged
   publishes are allowed. The first trusted publish must happen within 2 days.
3. In the package settings, enable **Require two-factor authentication and
   disallow tokens**.

Provenance is attached automatically because the repository and the package
are public.
