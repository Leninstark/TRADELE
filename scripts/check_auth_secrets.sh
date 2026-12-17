#!/usr/bin/env sh
# Daemon-free regression check for the frontend auth module (OPTPULSE-8).
#
# Asserts two things without needing a browser or a build:
#   1. The previously hard-coded default password literal no longer appears
#      anywhere under UI/src (source or any other checked-in artifact).
#   2. `listUsers()` / `needsFirstRunSetup()` in UI/src/auth.ts no longer seed
#      a pre-populated admin record — a fresh install must ship with zero
#      stored users, not a default credential.
#
# Exit code 0 = pass, 1 = fail (with a message explaining what and why).

set -eu

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$repo_root"

AUTH_FILE="UI/src/auth.ts"
LEAKED_LITERAL="Iamstark@123"

fail() {
    echo "FAIL: $1" >&2
    exit 1
}

echo "Checking that the leaked default-password literal is gone from UI/src..."
if grep -rF -- "$LEAKED_LITERAL" UI/src >/dev/null 2>&1; then
    fail "'$LEAKED_LITERAL' still appears under UI/src — it must not ship in source or bundle"
fi
echo "OK: literal not found."

echo "Checking $AUTH_FILE no longer seeds a default admin credential..."
if grep -qE "DEFAULT_PASSWORD|seedUsers\s*\(" "$AUTH_FILE"; then
    fail "$AUTH_FILE still references a seeded default password (DEFAULT_PASSWORD / seedUsers) — first run must require operator-chosen setup instead"
fi
if ! grep -q "needsFirstRunSetup" "$AUTH_FILE"; then
    fail "$AUTH_FILE is missing needsFirstRunSetup() — first-run setup gate was removed"
fi
if ! grep -qE "localStorage\.getItem\(USERS_KEY\)" "$AUTH_FILE"; then
    fail "$AUTH_FILE no longer reads USERS_KEY from localStorage as expected"
fi
echo "OK: no seeded default credential; first-run setup gate present."

echo "All checks passed."
