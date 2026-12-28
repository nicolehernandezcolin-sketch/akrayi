#!/usr/bin/env bash
# Builds the site and puts it on the gh-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
tmp=$(mktemp -d); cp -r dist/. "$tmp"; touch "$tmp/.nojekyll"
git fetch -q origin gh-pages 2>/dev/null && parent="-p FETCH_HEAD" || parent=""
# keep the custom domain that GitHub Pages stores on the branch
if [ -n "$parent" ] && git cat-file -e FETCH_HEAD:CNAME 2>/dev/null; then git show FETCH_HEAD:CNAME > "$tmp/CNAME"; fi
idx=$(mktemp -u); export GIT_INDEX_FILE="$idx"
git --work-tree="$tmp" add -A -f .
tree=$(git write-tree); unset GIT_INDEX_FILE; rm -f "$idx"
commit=$(git commit-tree "$tree" $parent -m "Publish site from $(git rev-parse --short HEAD)")
git push origin "$commit:refs/heads/gh-pages"
rm -rf "$tmp"
