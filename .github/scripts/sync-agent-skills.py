#!/usr/bin/env python3
"""Refresh the copies of tyk-skills skills under .mintlify/skills from a tyk-skills checkout.

A skill is mirrored when .mintlify/skills/<name>/ exists here and skills/<name>/SKILL.md exists
upstream. Docs-owned skills with no upstream match (such as tyk-skills) are left alone. Only
SKILL.md is copied, because Mintlify serves only that file, and a note under the frontmatter
records the source commit and where the reference files live.
"""

import argparse
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SKILLS_DIR = REPO_ROOT / ".mintlify" / "skills"
UPSTREAM = "https://github.com/TykTechnologies/tyk-skills"
RAW = "https://raw.githubusercontent.com/TykTechnologies/tyk-skills"


def last_commit(source: Path, path: str) -> tuple[str, str]:
    out = subprocess.run(
        ["git", "-C", str(source), "log", "-1", "--format=%h %cs", "--", path],
        check=True, capture_output=True, text=True,
    ).stdout.split()
    if len(out) != 2:
        raise RuntimeError(f"no commit found for {path}; clone tyk-skills with full history")
    return out[0], out[1]


def render(name: str, upstream_text: str, sha: str, date: str) -> str:
    if not upstream_text.startswith("---\n"):
        raise RuntimeError(f"{name}: upstream SKILL.md has no YAML frontmatter")
    end = upstream_text.index("\n---\n", 4) + len("\n---\n")
    note = (
        f"\n> This is a copy of the `{name}` skill from the [tyk-skills]({UPSTREAM}) repository "
        f"(`main` at commit `{sha}`, {date}). Its `references/` files are not served from tyk.io. "
        f"Read them from {UPSTREAM}/tree/main/skills/{name}/references "
        f"(raw files: `{RAW}/main/skills/{name}/references/<file>`). "
        "For the full set of Tyk skills with their scripts, install the plugin as the `tyk-skills` "
        "skill describes.\n"
    )
    return upstream_text[:end] + note + upstream_text[end:]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="path to a tyk-skills checkout (full history)")
    parser.add_argument("--check", action="store_true", help="report drift and exit 1, write nothing")
    args = parser.parse_args()

    changed = []
    for local in sorted(SKILLS_DIR.glob("*/SKILL.md")):
        name = local.parent.name
        rel = f"skills/{name}/SKILL.md"
        upstream = args.source / rel
        if not upstream.is_file():
            print(f"skip {name}: docs-owned, no {rel} upstream")
            continue
        sha, date = last_commit(args.source, rel)
        new = render(name, upstream.read_text(encoding="utf-8"), sha, date)
        if new == local.read_text(encoding="utf-8"):
            print(f"ok   {name}: up to date with {sha}")
            continue
        changed.append(f"{name} -> {sha} ({date})")
        print(f"sync {name}: {sha} ({date})")
        if not args.check:
            local.write_text(new, encoding="utf-8")

    if changed and args.check:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
