#!/usr/bin/env bash
# Install portable data-viz-dev skills for global Cursor use on this machine.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
AGENTS_DIR="${HOME}/.agents/skills/data-viz-dev"
CURSOR_LINK="${HOME}/.cursor/skills/data-viz-dev"
STORE_DIR="${HOME}/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/u536821612/files/skills/data-viz-dev"

echo "Source: ${ROOT}"

rm -rf "${AGENTS_DIR}"
mkdir -p "$(dirname "${AGENTS_DIR}")"
cp -R "${ROOT}" "${AGENTS_DIR}"
# Keep install script path relative inside copy
echo "Installed to ${AGENTS_DIR}"

mkdir -p "$(dirname "${CURSOR_LINK}")"
rm -f "${CURSOR_LINK}"
# Cursor discovers a skill when SKILL.md is at skills/<name>/SKILL.md
# Point the link at the pack root (contains SKILL.md)
ln -sfn "${AGENTS_DIR}" "${CURSOR_LINK}"
echo "Linked ${CURSOR_LINK} -> ${AGENTS_DIR}"

if [[ -d "$(dirname "${STORE_DIR}")" ]]; then
  rm -rf "${STORE_DIR}"
  mkdir -p "$(dirname "${STORE_DIR}")"
  cp -R "${ROOT}" "${STORE_DIR}"
  echo "Synced user Agent Store: ${STORE_DIR}"
else
  echo "Skip Agent Store (directory not found)."
fi

echo "Done. In any project, ask the agent to use data-viz-dev skills."
