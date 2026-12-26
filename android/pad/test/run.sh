#!/usr/bin/env bash
# Tests for Harris Party Pad's search and pipe (plain Java, no Android SDK needed).
# Run from anywhere:  android/pad/test/run.sh
set -euo pipefail
here="$(cd "$(dirname "$0")/../.." && pwd)"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
javac -d "$out" "$here/pad/src/main/java/com/harrispartypack/pad/"*.java "$here/app/src/main/java/com/harrispartypack/tv/GameServer.java" "$here/pad/test/PadTest.java"
java -cp "$out" PadTest
