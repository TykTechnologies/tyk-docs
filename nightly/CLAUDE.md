# Rules for AI Assistant

This repository contains technical documentation for Tyk products. The primary audience is developers integrating with or operating Tyk. Documentation is increasingly consumed by AI agents as well as humans, so accuracy and consistency of terminology are essential. Ambiguous or inconsistent language creates errors downstream.

The rules are split into six areas. Read all of them before making non-trivial changes.

## Writing Style and Repository Conventions

[`claude/writing-style-and-conventions.md`](/nightly/claude/writing-style-and-conventions.md) covers:

- Auto-generated files you must not edit directly
- Writing style rules (product names, language, lists, headings, API definition types, structure, dollar signs, diagrams)
- The STE100 Simplified Technical English style check

## Release Notes

[`claude/release-notes.md`](/nightly/claude/release-notes.md) covers the conventions for release notes, such as the Docker image digests in the **Downloads** section. Read it before you add or update a release note.

## Reviewing Documentation PRs

[`claude/docs-review.md`](/nightly/claude/docs-review.md) covers how to review a documentation PR and how to apply review suggestions:

- Review order: content first, then placement, TODOs, and code checks
- Duplication, length, wording, and availability rules
- Sections to leave out, and features that no release includes
- TODO comment formats for screenshots and reference links
- How to apply suggestions, validate, and resolve threads

Read it before you review a PR or apply review suggestions.

## Pull Request Labels

Each pull request to `main` must have one version label before it merges.

| Label | When to use it |
|-------|----------------|
| Product version, such as `5.17` | The change documents a feature or fix that ships in that version. Merge the PR when that version releases. |
| `now` | The change does not depend on a release, such as a correction or a new guide for released behaviour. Merge the PR to the current latest docs when it is ready. |

- Use only one of these labels. If you do not know the version, ask. Do not guess.

## Images and Screenshots

- Do not delete or rename files in `img/`. Older docs versions link to `/img/...` on this branch. Add a new file instead.
- Playwright scripts in [`screenshots/`](/nightly/screenshots/README.md) make the product screenshots for the Dashboard, Developer Portal, AI Studio, and Tyk Cloud. [`screenshots/manifest.yaml`](/nightly/screenshots/manifest.yaml) lists each image.
- Do not edit an image that has `source: auto` in the manifest. Change its script. The next refresh replaces manual edits.
- Each image that you add or change under `img/` must have a manifest entry. Use `source: manual` for third-party screens and `source: diagram` for diagrams.
- Commit only images that `npm run capture` (or `capture:<product>`) makes. These commands run in the Playwright container, so fonts render the same everywhere.
- Show the full screen (header and sidebar) and highlight the element that the step refers to. Use only sample data (`example.com`). Do not show real names, IDs, keys, or credentials.
- Add one image for each screen that the reader must find or complete. Do not add an image for a step that the text already names, such as one button or menu item.
- Write alt text that describes what the image shows.
- Do not use transparent backgrounds. Diagrams must have a white background.
- Do not backport a screenshot refresh for a newer product version to older release branches.

## Information Architecture Policy

Given a piece of content, where does it go? [`claude/ia-policy/`](/nightly/claude/ia-policy/01-purpose-and-scope.md) answers this. It governs content types, navigation placement, file paths and naming, and recommended frontmatter. It does not govern voice, grammar, or formatting; that is the writing style rules above.

1. [Purpose and Scope](/nightly/claude/ia-policy/01-purpose-and-scope.md)
2. [Principles](/nightly/claude/ia-policy/02-principles.md)
3. [Content Types](/nightly/claude/ia-policy/03-content-types.md)
4. [Navigation](/nightly/claude/ia-policy/04-navigation.md)
5. [The Placement Decision Procedure](/nightly/claude/ia-policy/05-placement-procedure.md)
6. [Paths and Naming](/nightly/claude/ia-policy/06-paths-and-naming.md)
7. [Frontmatter Schema](/nightly/claude/ia-policy/07-frontmatter-schema.md)

Before you place or restructure content, use the procedure in file 5 as a guide.

### How to use the IA policy

The IA policy describes the target state of the docs. It is guidance, not a gate.

- Most existing pages do not follow the policy yet. This is expected.
- Apply the policy to new pages where it makes sense.
- On pages that you edit, you can suggest improvements that move them toward the policy.
- Do not block a PR, refuse a placement, or restructure unrelated pages because of the policy.
- If the policy conflicts with the conventions of nearby pages, keep the page consistent with its neighbours. Mention the difference in the PR description.
- No CI check enforces the policy.
- The policy will change as the docs improve. If a rule does not fit real content, propose a change to the policy.
