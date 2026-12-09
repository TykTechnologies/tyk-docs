#!/usr/bin/env python3
"""Check the Go version in release notes against the Go version in the published image.

For each pinned `docker pull image:tag@sha256:...` command in the release notes,
the script downloads the linux/amd64 image from Docker Hub, finds the Go binary
in it, and reads the Go version that the binary was built with. It then compares
that version with the Golang row of the 3rd party dependencies table in the same
release section:

- The row must give the patch version (for example, 1.26.10), and it must match the binary.

A release section runs from its X.Y.Z release heading to the next heading of
level 1-3. Sections without a pinned image or a Golang row are skipped.

Use --changed-since <git ref> to check only the release sections changed since that ref.
"""

import argparse
import glob
import gzip
import io
import re
import subprocess
import sys
import tarfile

from check_docker_digests import DEFAULT_GLOB, MANIFEST_ACCEPT, find_pulls, release_sections, section_at

GO_ROW_RE = re.compile(r"^\|\s*\[(?:Golang|Go)\]\([^)]*\)\s*\|\s*([^|]*)\|")
GO_VERSION_RE = re.compile(r"\b1\.\d+(?:\.\d+)?\b")
BUILDINFO_MAGIC = b"\xff Go buildinf:"
MIN_BINARY_SIZE = 1 << 20


def go_rows(path):
    rows = []
    with open(path, encoding="utf-8") as f:
        for lineno, line in enumerate(f, 1):
            m = GO_ROW_RE.match(line)
            if m:
                rows.append((lineno, GO_VERSION_RE.findall(m.group(1))))
    return rows


def attach_sections(pulls):
    """Give each pull its release section and the Golang row in that section."""
    cache = {}
    for p in pulls:
        if p["file"] not in cache:
            cache[p["file"]] = (release_sections(p["file"]), go_rows(p["file"]))
        sections, rows = cache[p["file"]]
        p["section"] = section_at(sections, p["line"])
        in_section = [r for r in rows if p["section"] and p["section"]["start"] <= r[0] <= p["section"]["end"]]
        p["go_row"] = in_section[0] if in_section else None
    return [p for p in pulls if p["section"]]


def changed_lines(ref, path):
    out = subprocess.run(["git", "diff", "-U0", ref, "--", path],
                         capture_output=True, text=True, check=True).stdout
    lines = set()
    for m in re.finditer(r"^@@ -\S+ \+(\d+)(?:,(\d+))? @@", out, re.M):
        start, count = int(m.group(1)), int(m.group(2) or 1)
        lines.update(range(start, start + max(count, 1)))
    return lines


def buildinfo_version(data):
    """Return the Go version recorded in a Go binary (Go 1.18 and later), or None."""
    pos = data.find(BUILDINFO_MAGIC)
    while pos != -1:
        if pos % 16 == 0 and len(data) >= pos + 32 and data[pos + 15] & 0x2:
            length, shift, i = 0, 0, pos + 32
            while i < len(data):
                b = data[i]
                length |= (b & 0x7F) << shift
                i += 1
                if not b & 0x80:
                    break
                shift += 7
            version = data[i:i + length].decode("ascii", "replace")
            if version.startswith("go"):
                return version[2:]
        pos = data.find(BUILDINFO_MAGIC, pos + 1)
    return None


class Registry:
    def __init__(self, session):
        self.session = session
        self.tokens = {}

    def _headers(self, repo, accept=None):
        if repo not in self.tokens:
            self.tokens[repo] = self.session.get(
                "https://auth.docker.io/token",
                params={"service": "registry.docker.io", "scope": f"repository:{repo}:pull"},
                timeout=20,
            ).json()["token"]
        headers = {"Authorization": f"Bearer {self.tokens[repo]}"}
        if accept:
            headers["Accept"] = accept
        return headers

    def manifest(self, repo, ref):
        return self._get(repo, f"manifests/{ref}", MANIFEST_ACCEPT, 30).json()

    def blob(self, repo, digest):
        return self._get(repo, f"blobs/{digest}", None, 300).content

    def _get(self, repo, path, accept, timeout):
        url = f"https://registry-1.docker.io/v2/{repo}/{path}"
        resp = self.session.get(url, headers=self._headers(repo, accept), timeout=timeout)
        if resp.status_code == 401:  # Docker Hub tokens expire after 5 minutes
            self.tokens.pop(repo, None)
            resp = self.session.get(url, headers=self._headers(repo, accept), timeout=timeout)
        resp.raise_for_status()
        return resp

    def go_version(self, image, digest):
        """Return (version, path) for the largest Go binary in the top-most layer that has one."""
        repo = image if "/" in image else f"library/{image}"
        manifest = self.manifest(repo, digest)
        if "manifests" in manifest:
            amd64 = [m for m in manifest["manifests"]
                     if m.get("platform", {}).get("os") == "linux"
                     and m.get("platform", {}).get("architecture") == "amd64"]
            if not amd64:
                raise RuntimeError("no linux/amd64 image in the index")
            manifest = self.manifest(repo, amd64[0]["digest"])
        for layer in reversed(manifest["layers"]):
            raw = self.blob(repo, layer["digest"])
            if raw[:2] == b"\x1f\x8b":
                raw = gzip.decompress(raw)
            found = []
            with tarfile.open(fileobj=io.BytesIO(raw)) as tar:
                for member in tar:
                    if not member.isfile() or member.size < MIN_BINARY_SIZE:
                        continue
                    data = tar.extractfile(member).read()
                    if data[:4] != b"\x7fELF":
                        continue
                    version = buildinfo_version(data)
                    if version:
                        found.append((member.size, version, "/" + member.name.lstrip("./")))
            if found:
                _, version, path = max(found)
                return version, path
        raise RuntimeError("no Go binary found in the image")


def minor(version):
    return ".".join(version.split(".")[:2])


def compare(stated, actual):
    """Return an error message, or None if the stated versions match the binary."""
    for v in stated:
        if v.count(".") < 2:
            return f"release notes say Go {v}. Give the patch version: the image is built with Go {actual}"
        if v != actual:
            return f"release notes say Go {v}, but the image is built with Go {actual}"
    return None


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("files", nargs="*", help=f"files to check (default: {DEFAULT_GLOB})")
    parser.add_argument("--changed-since", metavar="REF",
                        help="check only release sections with lines changed since this git ref")
    args = parser.parse_args(argv)

    paths = args.files or sorted(glob.glob(DEFAULT_GLOB))
    pulls = attach_sections(find_pulls(paths))

    if args.changed_since:
        changed = {path: changed_lines(args.changed_since, path) for path in paths}
        pulls = [p for p in pulls
                 if any(p["section"]["start"] <= n <= p["section"]["end"] for n in changed[p["file"]])]

    pulls = [p for p in pulls if p["go_row"] and p["go_row"][1]]
    if not pulls:
        print("✅ No release section with a pinned image and a Golang row to check.")
        return 0

    import requests
    registry = Registry(requests.Session())
    errors, warnings, cache = [], [], {}
    for p in pulls:
        where = f"{p['file']}:{p['go_row'][0]}"
        ref = f"{p['image']}:{p['tag']}"
        if p["digest"] not in cache:
            try:
                cache[p["digest"]] = registry.go_version(p["image"], p["digest"])
            except Exception as e:  # network problems must not block unrelated docs PRs
                cache[p["digest"]] = e
        result = cache[p["digest"]]
        if isinstance(result, Exception):
            warnings.append(f"{where}: could not read the Go version from {ref}: {result}")
            continue
        actual, binary = result
        stated = p["go_row"][1]
        error = compare(stated, actual)
        if error:
            errors.append(f"{where}: {ref}: {error} ({binary})")
        else:
            print(f"✅ {where}: {ref}: Go {actual} ({binary}), release notes say {', '.join(stated)}")

    for w in warnings:
        print(f"⚠️  {w}")
    for e in errors:
        print(f"❌ {e}")
    if errors:
        print(f"\n❌ Found {len(errors)} Go version problem(s) in {len(pulls)} pinned image(s).")
        return 1
    print(f"\n✅ {len(pulls)} pinned image(s) checked.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
