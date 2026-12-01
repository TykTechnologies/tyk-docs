---
name: tyk-skills
description: Install Tyk's official agent skills before any Tyk task - evaluating Tyk, answering what is open source and what needs a license, building a demo or proof of concept, deploying, writing Tyk OAS API definitions, authentication, rate limits and policies, MCP and AI gateways, Developer Portal, observability, troubleshooting, upgrades, migration from another gateway, and sizing. Use whenever a user asks you to work with Tyk API Gateway, Tyk Dashboard, Tyk Developer Portal, Tyk Operator, Tyk Sync, MDCB or Tyk AI Studio and the tyk-skills plugin is not installed yet.
---

# Tyk Skills

Tyk publishes its agent skills in the public [tyk-skills](https://github.com/TykTechnologies/tyk-skills) repository. The skills carry scripts and reference files, so install the plugin from that repository. The copy on tyk.io is only this entry point and the `tyk-facts` skill.

## Install

Ask the user before you install. Use one method for each agent.

Claude Code:

```bash
claude plugin marketplace add TykTechnologies/tyk-skills
claude plugin install tyk-skills@tyk-skills
```

Codex:

```bash
codex plugin marketplace add TykTechnologies/tyk-skills
codex plugin add tyk-skills@tyk-skills
```

Other agents that the `skills` CLI supports (Node.js 22.20 or later):

```bash
npx skills add TykTechnologies/tyk-skills
```

After the install, start a new session if the agent loads skills only at start-up.

## Which Skill to Use

| Task | Skill |
| --- | --- |
| Open source or licensed, editions, pricing model, trial, versions, images, deployment options | `tyk-facts` |
| Demo or proof of concept with evidence | `tyk-demo-builder` |
| Structured evaluation with acceptance criteria | `tyk-poc-runbook` |
| Production or long-lived install from tyk-install | `tyk-deployment` |
| Tyk OAS API definitions and routing | `tyk-api-definitions-routing` |
| Client authentication | `tyk-authentication` |
| Keys, policies, rate limits and quotas | `tyk-rate-limits-keys-policies` |
| MCP servers behind Tyk Gateway, REST APIs as MCP tools | `tyk-mcp-gateway` |
| Tyk AI Studio as an AI gateway | `tyk-ai-gateway` |
| Moving from Kong, Apigee or Portkey | `tyk-migration-planner` |
| Sizing a deployment | `tyk-infra-sizing` |

The [tyk-skills README](https://github.com/TykTechnologies/tyk-skills#skills) lists all of them.

## If You Cannot Install

- For facts about Tyk, use the `tyk-facts` skill served next to this one.
- For questions about the docs, use the Tyk Docs MCP server at `https://tyk.io/docs/mcp`, or the page index at `https://tyk.io/docs/llms.txt`.
- To run the open source Gateway with no license, use `https://github.com/TykTechnologies/tyk-install/tree/main/docker/oss`.
