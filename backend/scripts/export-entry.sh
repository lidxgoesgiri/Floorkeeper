#!/usr/bin/env bash
# export-entry.sh <entry> <clone of the BYTEX repository>
# Copies one entry with its source and tests into the clone, then runs there every command of the entry's README,
# the tests of the entry, and the two test classes of the Engine that read the folder. Stops at the first thing that
# is wrong.
set -euo pipefail

entry=$1
clone=$(cd "$2" && pwd)
repo=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
folder=examples/community/lidxgoesgiri-floorkeeper-$entry
[ "$entry" = loan ] && other=Payroll || other=Loan

if [ -n "$(git -C "$repo" status --porcelain)" ]; then
  echo "The export takes what is committed, and there are changes that are not." >&2
  exit 1
fi

rm -rf "${clone:?}/$folder"
mkdir -p "$clone/$folder"
for part in "entries/$entry" src; do
  git -C "$repo" -c core.autocrlf=false archive "HEAD:backend/$part" | tar -x -C "$clone/$folder"
done
cd "$clone/$folder"
rm -rf "Floorkeeper.Strategies/$other" "Floorkeeper.Tests/$other" Floorkeeper.Tests/Repo Floorkeeper.Site

email=$(git -C "$repo" config user.email || true)
if grep -rInE "[A-Za-z]:\\\\|/Users/|/home/|${email:-@@@}" .; then
  echo "These lines show a path or an address of the computer the entry was made on." >&2
  exit 1
fi

cd "$clone"
awk '/^```$/ { on = 0 } on; /^```sh$/ { on = 1 }' "$folder/README.md" | bash -euo pipefail
dotnet test "$folder/Floorkeeper.Tests"
dotnet test tests/Bytex.Cli.Tests --filter "FullyQualifiedName~ShippedExampleTests|FullyQualifiedName~ShippedArtifactsTests"

echo "All of it works. To commit it in $clone: git add $folder"
