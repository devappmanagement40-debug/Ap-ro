#!/usr/bin/env bash
set -euo pipefail

# Keep merged builds reproducible and ready for the Plesk runtime.
pnpm install --frozen-lockfile
npm run build
