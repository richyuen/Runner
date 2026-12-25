#!/usr/bin/env bash
# Runs a Blender script headless with the portable build: tools/bl.sh runner.py --preview=dir
here="$(cd "$(dirname "$0")/.." && pwd)"
exe="$(ls -d "$here"/.tools/blender-*/blender.exe 2>/dev/null | tail -1)"
script="$1"; shift
"$exe" -b --factory-startup -P "$here/tools/blender/$script" -- "$@" 2>&1 | grep -vE '^\s*$|^Info|INFO|Fra:|^Saved|^Time:|Blender quit|^Blender [0-9]'
