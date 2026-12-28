# Writing Style and Repository Conventions


## Auto-generated files

The following files and directories are auto-generated from source code in other repositories. **DO NOT EDIT THEM DIRECTLY IN THIS REPOSITORY.**

If you need to make changes to the content of these files, you must create a pull request against the appropriate source code repository.

### Swagger API Documentation

All files under `swagger/` are auto-generated from source code repositories and must not be edited directly.

### Environment Variable and Configuration Pages

The following pages are auto-generated:

- `tyk-oss-gateway/configuration.mdx`
- `tyk-dashboard/configuration.mdx`
- `tyk-pump/tyk-pump-configuration/tyk-pump-environment-variables.mdx`
- `tyk-multi-data-centre/mdcb-configuration-options.mdx`
- `tyk-configuration-reference/tyk-identity-broker-configuration.mdx`

The above pages can be edited, but they reference snippets which are imported from other files. These imported snippets cannot be edited directly:

- `snippets/gateway-config.mdx`
- `snippets/dashboard-config.mdx`
- `snippets/pump-config.mdx`
- `snippets/mdcb-config.mdx`


### Tyk OAS API Reference

The Tyk OAS API reference page at `api-management/gateway-config-tyk-oas.mdx` imports `x-tyk-gateway` content from `/snippets/x-tyk-gateway.mdx`, which is auto-generated and must not be edited directly.

### MDX-Breaking Characters in Synced Content

The auto-sync pipeline (Go doc-comments in `TykTechnologies/tyk` and other component repos, pulled into `snippets/gateway-config.mdx`, `snippets/x-tyk-gateway.mdx`, and the other auto-generated files above) can introduce literal `{...}` or `<...>` text that MDX parses as a JS expression or an unclosed HTML/JSX tag, breaking the build (`Could not parse expression with acorn`, `Expected a closing tag for <name>`). This happens even when the source Go comment wraps the text in backticks, since backtick code-spans have been observed not to always survive the sync into MDX.

If a sync introduces this: wrap the offending span in backticks in the synced `.mdx` file as an immediate fix (it will be overwritten by the next sync, so also fix the source Go doc-comment to use backticks, and flag the sync pipeline if backticks were already present in the source but stripped in transit).

### Tyk Operator CRD Reference

The Tyk Operator CRD reference page at `product-stack/tyk-operator/crd-reference.mdx` imports its field content from `/snippets/operator-crd-reference.mdx`, which is auto-generated from the Tyk Operator CRD schemas and must not be edited directly. To change a field description, edit the Go doc-comments in the `tyk-operator-internal` repository.

---


## Writing Style Rules

Apply these rules to all content in this repository.

### Product Names

- Tyk product names are always capitalised: Tyk Gateway, Tyk Dashboard, Tyk Pump, Tyk Operator, Tyk Portal, Tyk MDCB, Tyk Sync, Tyk Identity Broker.
- Use the full product name (for example, Tyk Dashboard) rather than the short form (Dashboard) to avoid confusion with generic terms.
- When a word is used generically and does not refer to the Tyk component, do not capitalise it. For example: "a gateway" (generic), "Tyk Gateway" (the product).
- When you use the short form of a Tyk component, capitalise it: "the Gateway", "the Dashboard", "the Portal". This also applies in compounds such as "Gateway-level" and in tables and link text.
- Use product names, not GitHub repository names. Write "Tyk Charts" or "Tyk Sync", not `tyk-charts` or `tyk-sync`.
- Write "Developer Portal" or "Tyk Developer Portal". Do not write "Enterprise Developer Portal" or "EDP".
- Write "Tyk Operator" for the product. Do not write "the operator", because it can mean a person.
- Avoid repeating the full product name in close proximity. Once established as the subject, use "it", "its", or a descriptive shorthand (such as "registered APIs" instead of "APIs registered on Tyk Gateway") to avoid awkward repetition.
- Introduce Tyk Identity Broker by its full name, then use the abbreviation TIB on the rest of the page.
- Tyk MDCB stands for Tyk Multi Data Centre Bridge. Write Tyk MDCB. Spell out the full name only where the reader needs to know what it stands for, such as on its overview page.

### Tyk Concepts

- Capitalize Tyk concepts: Policy, Session, Organisation, Product, Plan, Asset, API Fragment, API Template.
- Write "Policy", not "Security Policy". The exception is the Tyk Operator `SecurityPolicy` resource, which keeps its kind name.
- Write "Session" for the object that stores access rights, quotas and rate limits. Do not call it a "key", an "access token" or a "credential".
- Capitalize Developer Portal concepts: Live Portal, Admin Portal, API Owner, API Consumer, Provider, Catalog, Developer App, Organisation. The Developer Portal uses Products and Plans. Do not write "Policies" for Developer Portal objects.
- Write "MCP Proxy" and "MCP Proxy definition". Do not write "MCP API" or "MCP Proxy API". MCP Gateway is a capability of Tyk Gateway, not a separate component.
- Give a new concept one name, define it once, and use that name everywhere, including headings and other component pages. Two names for one concept make the reader think there are two things.
- Use the feature name that the docs, the UI and the configuration fields use in the target version. For example, if the field is `ProviderConstraints`, write "constraint", not "restriction". Do not use a ticket title, a code name or the name of a later version.
- Write UI labels exactly as they appear in the UI, in bold. Write literal values exactly, in backticks.
- Do not name an endpoint after its middleware. Write "an endpoint with Allow list middleware", not "an Allow list endpoint".
- Write "child API" for each version of a versioned API. Do not write "version API".
- Write HTTP status codes with the prefix and the reason phrase, for example `HTTP 404 Not Found`.

### API and Component Names

- Write "Tyk Gateway API" for the `/tyk/` endpoints of Tyk Gateway. Never write "Gateway API" or "Control API" for them. Use the same pattern for other components, for example "Tyk Dashboard API".
- Write "Kubernetes Gateway API" for the Kubernetes specification. Never write "Gateway API" alone.
- Write "upstream services" for the services that Tyk sends requests to.
- Write "Control Plane" and "Data Plane" (capitalised), and "Data Plane Gateways". Do not write "worker Gateway", "edge Gateway", "management Gateway" or "dataplane".
- Write "distributed Data Plane" or "distributed deployment" for any deployment with separate Control Plane and Data Plane. A "hybrid" Data Plane is one specific type. Do not use "hybrid" for all of them.
- Write "in-memory storage (typically Redis)" for the Tyk Gateway storage dependency, because it is not always Redis.
- Write "Tyk Vendor Extension (`x-tyk-api-gateway`)" for the Tyk section of a Tyk OAS API definition.
- Write "OpenAPI document" for the API description that a user imports. Do not write "OpenAPI specification" for it. The OpenAPI Specification is the standard.
- Certificate authentication and mutual TLS are different features. Do not write "Certificate authentication (mTLS)" or describe one as the other.
- Use the full vendor name for third-party products on first mention, for example "HashiCorp Vault", not "Vault".

### OpenAPI and Swagger

- Write "OpenAPI" for the specification in general.
- Write "OpenAPI 2.0 (Swagger)" the first time you mention Swagger 2.0 specifically.
- Keep "Swagger" only for literal UI labels, API fields, endpoints and flags, and SmartBear tools. Examples: `doc_type: swagger`, `/api/import/swagger/`, `--import-swagger`, `swagger_custom_url`, Swagger UI and swagger.io.
- Do not rename URL slugs, image files or the `swagger/` directory. Do not rewrite archived release notes.

### Language

- No em-dashes (—) or en-dashes (–). Use a hyphen or restructure the sentence instead. Em-dashes and en-dashes are associated with AI-generated content and should be avoided.
- Do not use "like" to mean "such as" or "for example". Use those words explicitly.
- Use "such as" or "for example" when introducing examples.
- Use American English spelling for general terminology: "behavior" not "behaviour", "authorization" not "authorisation", "color" not "colour", and so on.
- Exception: Tyk-specific proper nouns that use British spelling must retain that spelling and be capitalised to signal they are intentional. Examples: Organisation, Synchroniser, Multi Data Centre Bridge. Do not correct these to American English.
- When you describe a concept that belongs to a third party, use its terms and spelling, for example the InfluxDB "organization". The British spelling exception applies only to Tyk's own terms.
- Do not use "operator" for a person, because it can be confused with Tyk Operator. Write administrator, platform team or user instead.
- Avoid contrast constructions such as "X, not Y" or "not just X, but Y", and slogan-style headings. They read as marketing copy. State facts plainly.
- Do not pack a multi-part explanation into one long paragraph. Use short sentences or bullets.
- Describe what the user sees or can do. Do not describe internal mechanisms such as function names, struct or Go field names, RPC methods, internal endpoints or the build process of an image, because the user cannot act on them.
- Remove marketing words and filler, such as "comprehensive", "enterprise-grade", "seamless", "the full power of" and "efficiently". State the fact.
- Do not overclaim. Describe only what the change does. Do not write "full support" or "across the platform" unless it is true.
- Do not use vague quantifiers such as "most of the remaining gaps" or "much closer to". They make the reader think that something is missing. Be specific, or remove the statement.
- Describe a feature on its own terms. Do not compare it with unrelated features, other endpoints or old workarounds unless the difference matters to the reader.
- State the exact scope of each statement: the component, the API definition type, the fields, the deployment model and the versions that it applies to. Do not make a claim wider or narrower than the change.
- Use "could" for a problem that occurred only in some conditions. Use "would" only when it always occurred.
- Do not use time-relative phrases such as "at the time of writing" or "currently". State the versions.
- Do not speculate about future versions, unreleased features or internal plans.
- Do not repeat a fact that the page, a table or a linked page already gives.
- Do not use "the" for a thing that the text has not introduced, such as "the email domain restriction" or "the previous TLS behavior". Name the setting or state the behavior, because the reader does not have the ticket.
- Write "existing" or "previous" for the earlier of two supported options. Write "legacy" only for a deprecated option.

### Lists

- End each bullet with a full stop if the bullet is a complete sentence.
- Do not add a full stop if the bullet is a fragment, a label, or a value (such as a field name, filename, or short noun phrase).

### Headings

- All headings use Title Case (capitalise all major words).
- This applies to `##`, `###`, and any bold text used as a heading substitute.

### API Definition Types

- Tyk OAS is the standard way to configure APIs. Tyk Classic is a legacy method.
- By default, write about creating and configuring APIs (or proxies). Do not name the definition format. For example, write "Create an API", not "Create a Tyk OAS API".
- Name the format only when it matters to the reader, for example in reference content, in migration guides, or where the behaviour differs between Tyk OAS and Tyk Classic.
- Mention Tyk Classic only as a legacy method. Do not add new Tyk Classic content unless the feature exists only there.
- Always use the full names "Tyk OAS APIs" and "Tyk Classic APIs". Never shorten to "OAS APIs" or "Classic APIs" alone. "OAS" in isolation could be confused with the OpenAPI Specification standard, which is a distinct concept.
- When content covers both Tyk OAS and Tyk Classic API definitions, always present Tyk OAS first.
- Write as if Tyk OAS is the default. Introduce Tyk Classic behaviour with "If using Tyk Classic, ..." rather than labelling both options symmetrically.

### Structure

- Progressive disclosure: introduce the concept before Tyk-specific terminology or configuration detail.
- Link to dedicated pages for detail rather than expanding inline.
- Aim for short pages. If a page is growing large, consider whether a concept deserves its own page.
- Write procedures as numbered steps. Start each step with an imperative verb. Do not use narrative such as "Begin by" or "Next,".
- Put prerequisites in a Prerequisites section. Do not repeat a prerequisite as a step. An item is a prerequisite or a step, not both.
- Introduce a variant of a procedure with a full sentence that names the condition, for example "To enable tracing when you use Docker Compose, add ...".
- Give complete examples. If you show a response, show all of it, explain each field, and show the error case where it is useful.
- Use placeholders such as `<PORT>` in examples. Do not use values from a local test setup.
- Start internal links with `/`, for example `/api-management/in-memory-database`. Do not use `https://tyk.io/docs/` for internal links. For the backport exception, see `release-notes.md`.
- Define or link a term on first use when it is a Tyk feature, a third-party concept or a term with more than one meaning.

### Configuration Fields

- Describe configuration fields in a table with Field and Description columns, and a Default column where useful. Do not use a bullet list.
- Name a configuration option by its full path in the configuration file, in snake_case, for example `http_server_options.max_version`. Do not use the Go field name (camelCase or PascalCase) or only the last segment. Link the option to the configuration reference.
- After a linked configuration option, write "or the equivalent environment variable". Do not list the environment variable as well, because the reference gives it.
- Describe what each field does, its allowed values and what each value does, its default and its constraints. Do not write generic text such as "Map of string keys to values".
- Give the effective default, for example "(default: unlimited)". Do not give a sentinel value only, such as "The default `0` means unlimited".
- Document only options that work in that context. Do not document internal, experimental or not-applicable options.
- Do not put worked examples in a configuration reference entry. Put them on the feature page.

### Version Availability

- Mark a new feature with `<Note>Available from Tyk X.Y.Z</Note>`, or an availability table that lists each component and version.
- On a page with an **Availability** section, add one sentence after the table. For example: "Agent tracing is available from Tyk AI Studio 2.3.0." Do not add a `<Note>` or edition caveats there. Refer to [Reviewing Documentation PRs](/nightly/docs-review.md#availability).

### Dollar Signs

- Mintlify renders text between two `$` characters as inline LaTeX math. Outside code blocks, put every `$` in backticks, for example `` `$TYK_OPERATOR_VERSION` `` or `` `$10` ``. A bare `$VAR` in prose, a callout, or a table cell can garble the rest of the paragraph.

### Diagrams

- When suggesting diagrams, include a comment block with instructions for the designer covering: purpose, structure, key visual elements, and design notes.
- Use `{/* ... */}` comment syntax in MDX files for diagram placeholders.

### Accuracy

- Verify each fact against the source code of the component, on the release branch of the target version. This includes configuration names, types and defaults, status codes, error and log messages, UI labels, and API endpoints. Tickets, drafts and PR descriptions can be wrong or out of date.
- List any fact that you could not verify as an open question in the PR description.

### Links to Generated Content

- A link to a new configuration option, such as `/tyk-oss-gateway/configuration#new_option`, fails the anchor check until the generated snippets are synced for the release. Keep the link, and wait for the sync before you merge.

---

## STE100 Style Check

This repo has tooling to check content against ASD-STE100 Simplified Technical English (short sentences, active voice, imperative procedure steps). It targets the same failure modes AI-generated prose tends to produce.

- `ste.yaml` (repo root) is the project config. It disables the dictionary-based rules (`approved-words`, `approved-form`, `abbreviation`, `punctuation`, `numbers`) because ASD-STE100's ~1,000-word aviation-maintenance dictionary doesn't cover general API vocabulary or Tyk product names. Only the style rules run: `sentence-length`, `passive-voice`, `ing-form`, `procedure-step`, `modal-verb`, `one-instruction`, `paragraph-length`, `noun-cluster`.
- `scripts/ste_check.py` is the wrapper. It diffs a branch against a base ref (default `origin/main`), strips YAML frontmatter/imports/JSX lines before checking (those aren't prose), and shells out to the `ste` CLI. Install the CLI with `go install github.com/probelabs/ste/cmd/ste@latest`.
  - `python3 scripts/ste_check.py`: check the current branch's diff before opening a PR.
  - `python3 scripts/ste_check.py path/to/file.mdx`: check a specific file directly, no git diff involved.
- `.github/workflows/ste100-check.yml` runs this as an advisory (non-blocking) PR comment on any PR touching `.mdx`/`.md` files. It does not gate merging. Not present on `production` (separate workflow/scripts set, no auto-sync from `main`).

Known false positives and rule limitations. Don't try to fix these by rewording; they're accepted residuals:
- `procedure-step` flags ordinary software verbs (`Configure`, `Restart`, `Create`, `Login`, `Import`, `Bind`, `Serve`, and similar) as "not an approved imperative verb". This is ASD-STE100's closed aviation-maintenance verb list; there's no config escape hatch (confirmed: adding a verb to `technical_names` does not suppress it). Only treat a `procedure-step` finding as real when the step doesn't open with a verb at all (for example it starts with "The", "This", "You", "If", "It").
- `ing-form` sometimes flags nouns that merely end in "-ing" as if they were gerunds, for example "string" (as in "connection string"), "signing" (as in "signing key"), "Operating" (as in "Operating System"). These are real compound technical terms, not verb forms, leave them as is.
- Short list items that read as fragments or labels (matching the Lists rule above, such as `- Your **Organization Name**`) can still trip `sentence-length`/`procedure-step` because the parser merges adjacent short lines into one pseudo-sentence. Treat these as accepted residuals rather than rewriting the list.
