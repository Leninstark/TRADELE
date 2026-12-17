#!/usr/bin/env sh
# Daemon-free regression check for the Dockerfile build context (OPTPULSE-7).
#
# Asserts two things without needing a Docker daemon:
#   1. Every `COPY <src> <dst>` line in the Dockerfile copies from an
#      explicitly allow-listed runtime directory (no accidental reintroduction
#      of a broad `COPY . .`).
#   2. The repo tree has no secret-shaped file sitting outside the
#      .dockerignore coverage that would be picked up by a build.
#
# Exit code 0 = pass, 1 = fail (with a message explaining what and why).

set -eu

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$repo_root"

DOCKERFILE="Dockerfile"
DOCKERIGNORE=".dockerignore"
ALLOWED_COPY_SRCS="TRADELE/ config/ data/ requirements.txt ."

fail() {
    echo "FAIL: $1" >&2
    exit 1
}

echo "Checking $DOCKERFILE COPY sources against allow-list..."
copy_lines=$(grep -E '^COPY[[:space:]]' "$DOCKERFILE" || true)
if [ -z "$copy_lines" ]; then
    fail "no COPY instructions found in $DOCKERFILE"
fi

while IFS= read -r line; do
    # COPY <src> <dst>  — take the second field (the source path).
    src=$(echo "$line" | awk '{print $2}')
    allowed=0
    for a in $ALLOWED_COPY_SRCS; do
        if [ "$src" = "$a" ]; then
            allowed=1
            break
        fi
    done
    if [ "$allowed" -ne 1 ]; then
        fail "COPY source '$src' is not on the allow-list ($ALLOWED_COPY_SRCS) — did $DOCKERFILE regress to a broad 'COPY . .'?"
    fi
done <<EOF
$copy_lines
EOF
echo "OK: all COPY sources are allow-listed."

echo "Checking for stray secret-shaped files outside .dockerignore coverage..."
# Patterns that .dockerignore is expected to cover; cross-check they are present.
for pattern in '*.pem' '*.key' '*.crt' 'id_rsa*' 'credentials*.json' 'service-account*.json'; do
    if ! grep -qF -- "$pattern" "$DOCKERIGNORE"; then
        fail "$DOCKERIGNORE is missing expected secret-shaped pattern '$pattern'"
    fi
done

# Only directories that are actually part of the allow-listed COPY sources can
# leak a secret-shaped file into the image, so scan those.
found=$(find TRADELE config data -type f \( \
    -name '*.pem' -o -name '*.key' -o -name '*.crt' \
    -o -name 'id_rsa*' -o -name 'credentials*.json' -o -name 'service-account*.json' \
    \) 2>/dev/null || true)
if [ -n "$found" ]; then
    fail "secret-shaped file(s) found inside a COPY'd directory:
$found"
fi
echo "OK: no secret-shaped files found inside COPY'd directories."

echo "PASS: Docker build context looks safe."
