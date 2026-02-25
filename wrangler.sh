#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export WRANGLER_HOME="${SCRIPT_DIR}/.wrangler-home"
mkdir -p "${WRANGLER_HOME}"

npx wrangler "$@"
