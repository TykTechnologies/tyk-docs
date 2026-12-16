# Configuration Reference Style

These rules define how to write one entry in a configuration reference. They apply to the generated snippets in `snippets/`: `gateway-config.mdx`, `dashboard-config.mdx`, `pump-config.mdx`, `mdcb-config.mdx`, and the TIB configuration reference.

The reference is the L0 layer (see [Content Types](ia-policy/03-content-types.md)). It owns every field name, environment variable, type, default, range, and version fact. Other pages link to it. They do not restate it.

## Where the Text Comes From

You cannot edit these snippets in this repository. The [tyk-config-info-generator](https://github.com/TykTechnologies/tyk-config-info-generator) makes them from the Go doc-comments in the component source:

| Snippet | Source file |
| :---- | :---- |
| `gateway-config.mdx` | `TykTechnologies/tyk/config/config.go` and `config/rate_limit.go` |
| `dashboard-config.mdx` | `TykTechnologies/tyk-analytics/config/config.go` |
| `pump-config.mdx` | `TykTechnologies/tyk-pump/config.go` and the pump structs marked `@PumpConf` |
| `mdcb-config.mdx` | `TykTechnologies/tyk-sink/config/config.go` |
| TIB reference | `TykTechnologies/tyk-identity-broker/configuration/config.go` |

The generator writes only the `###` heading, the `ENV:` line, and the `Type:` line. Everything else is the Go comment, copied without change. Thus, these rules are rules for Go comments. Make each change in the source repository. Then sync the snippet.

The generator does not show a field that has no doc-comment. Every field that users can set must have one.

## Entry Template

A rendered entry has this order. Leave out a line that does not apply. Do not change the order.

```mdx
### http_server_options.write_timeout
ENV: <b>TYK_GW_HTTPSERVEROPTIONS_WRITETIMEOUT</b><br />
Type: `int`<br />
Default: `120` (seconds)<br />
Range: `0` or more. `0` uses the default.<br />
Since: `<version>`<br />
Related: [proxy_default_timeout](#proxy-default-timeout)<br />

Sets how long Tyk Gateway waits to write the response to the client.
Increase it when upstream services respond slowly.

<Warning>
If `proxy_default_timeout` is greater than this value, the client connection closes before the upstream service responds.
</Warning>
```

The Go comment for this entry:

```go
// Sets how long Tyk Gateway waits to write the response to the client.
// Increase it when upstream services respond slowly.
//
// Default: `120` (seconds)
//
// Range: `0` or more. `0` uses the default.
//
// Since: `<version>`
//
// Related: [proxy_default_timeout](#proxy-default-timeout)
//
// Note:
//   If `proxy_default_timeout` is greater than this value, the client connection closes before the upstream service responds.
WriteTimeout int `json:"write_timeout"`
```

Put a blank `//` line between the trailer lines. MDX joins lines that have only one newline between them into one paragraph. A planned generator change will show the trailer lines under `Type:` (see [Enforcement](#enforcement)). Until then, the blank lines keep each fact on its own line.

## Rules

### 1. What the field does (required)

- The first sentence tells what the field controls.
- Use present tense and active voice. Follow ASD-STE100 (see [Writing Style and Repository Conventions](writing-style-and-conventions.md)).
- Do not start with the Go field name. Write "Sets the number of…", not "`MaxIdle` sets the number of…".
- Use the product names and terms from the writing style rules. For example, write "Tyk Gateway API", not "Control API".

### 2. When to change it (optional)

- Write one sentence that starts with "Change this when…" or a similar phrase.
- Add it only when the reason is not clear from rule 1.
- Do not explain how the feature works. That is concept content. Link to the concept page from `Related:`.

### 3. Value format (required for complex types)

- For `map`, slice (`[]`), and struct types, show the value in `tyk.conf` JSON and as an environment variable string.
- For simple types, do not add a format example. The `EnvTypeMapping` snippet at the top of the page covers them.

Example:

```text
In `tyk.conf`: `"upstream": {"*": "/certs/default.pem", "example.com": "ab23ef123"}`
As an environment variable: `*:/certs/default.pem,example.com:ab23ef123`
```

### 4. Default (required)

- Every field has a `Default:` line. This includes `bool` fields.
- Write the line as `Default: <literal in backticks> (<unit>)`. Use this exact form. Do not write "Defaults to", "(default: 30)", or "by default".
- The default is what the binary does when the field is not set. It is not the value in a sample `tyk.conf`, a Helm chart, or a Docker Compose file.
- If the code calculates the default, tell how. For example: `Default: number of CPU cores`.
- If the field has no default, write `Default: none`. Then tell what happens when the field is not set.
- Do not write a Go constant name. Write `Default: 30` (days), not `Default: DefaultWarningThresholdDays`.
- Find the default in the code, not in the old comment. Defaults can be in the `config.Default` struct or in the runtime code (for example, "`0` means 120 seconds"). The comment can be out of date.

### 5. Allowed values (required when limited)

- For numbers, write `Range:` with the minimum and maximum.
- For enums, write `Values:`. Put each value in backticks, followed by one short phrase about what it does.
- Write the special values when they exist: `0`, empty string, empty list, or `-1`. For example: "`0` means no limit."

### 6. Units (required for durations and sizes)

- Put the unit in the `Default:` line: `(seconds)`, `(milliseconds)`, `(bytes)`.
- If the unit is not clear, also write it in the first sentence.

### 7. Version and edition

- New fields must have `Since: <version>`. Use the first release that has the field, for example `5.3.0`.
- For older fields, add `Since:` only for fields added after the oldest supported LTS release.
- If a field does not work in all builds, add `Edition:`. For example: `Edition: Enterprise only`.

### 8. Deprecation

- Use the Go format: a paragraph that starts with `Deprecated:`. godoc and staticcheck recognise it.
- Write the deprecation version, the replacement field, and which field Tyk uses if both are set.
- Example:

  ```go
  // Deprecated: Deprecated in <version>. Use [ssl_certificates](#http-server-options-ssl-certificates) instead.
  // If you set both, Tyk Gateway uses <field>.
  ```
- Keep the entry until the field is removed from the code. Users search for old keys.
- Do not write "Not used in codebase" without a replacement or a version.

### 9. Relations to other fields

- Use these trailer lines. Each one links to the anchor of the other field:
  - `Requires:` — this field has no effect unless the other field has a given value.
  - `Overrides:` — this field replaces the other field when both are set.
  - `Ignored when:` — another setting turns this field off.
  - `Related:` — another field or a concept page that the reader must know about.
- Write the relation on both entries. If `proxy_default_timeout` names `write_timeout`, then `write_timeout` must name `proxy_default_timeout`.

### 10. Edge cases and callouts

- Write edge cases as plain sentences after rule 1 and rule 2.
- In the Go comment, a line `Note:` followed by lines indented two spaces becomes a `<Note>` block.
- Use a callout only for a security risk, data loss, or a broken connection, or for a fact that the reader would otherwise get wrong.
- Do not write "environment variables override `tyk.conf`" in an entry. The page states it one time at the top.

### 11. Links and MDX-safe text

- Write links as `[Title](/path#anchor)`. Use relative paths. Do not use `https://tyk.io/docs/...` links or bare URLs.
- To link to another field on the same page, use its anchor. The anchor is the key with dots and underscores changed to hyphens. For example, `http_server_options.write_timeout` becomes `#http-server-options-write-timeout`.
- Put backticks around text that contains `{`, `}`, `<`, or `>`. Otherwise, MDX can fail to build (see [Writing Style and Repository Conventions](writing-style-and-conventions.md)).

### 12. Section headers

- A struct that groups fields gets one sentence that tells what the group configures.
- Do not put defaults, ranges, or details in a section header.

## Rules for Other Pages

- Concept, how-to, and tutorial pages name the field and link to its anchor in the reference. They do not restate its default, range, type, or version.
- A how-to can show a value in an example configuration. The example must not say that the value is the default.
- Exceptions:
  - Release notes are a historical record. They can state values.
  - A page can have a `<Warning>` about a real trap with a field, for example an environment variable that behaves differently from the JSON key. Link to the reference entry from the warning.

## Enforcement

1. **Now:** Authors and reviewers use these rules in source PRs and in the sync PR in this repository.
2. **Planned generator change:** The generator reads the `Default:`, `Range:`, `Values:`, `Since:`, `Edition:`, `Related:`, and `Deprecated:` lines and shows them under `Type:` in the template order. It warns about:
   - A `bool` field without `Default:`
   - A description that starts with a Go identifier
   - An absolute `tyk.io/docs` link or a bare URL
   - A duration or size field without a unit
3. **Planned default check:** The generator compares `Default:` with the `config.Default` struct. It warns only when the struct value is not zero, because many defaults are in the runtime code.

Fix older entries one section at a time, with PRs to the source repository. Put content fixes and CI changes in separate PRs.
