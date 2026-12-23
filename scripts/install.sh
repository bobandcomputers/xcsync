#!/bin/sh
set -eu
find_opencode() {
  if [ -n "${XCSYNC_OPENCODE_CLI:-}" ] && try_opencode "$XCSYNC_OPENCODE_CLI"; then return 0; fi
  candidate=$(command -v opencode 2>/dev/null || true)
  if [ -n "$candidate" ] && try_opencode "$candidate"; then return 0; fi
  home=${HOME:-$(pwd)}
  config=${XDG_CONFIG_HOME:-$home/.config}
  case "$(uname -m)" in
    aarch64|arm64) arch=arm64 ;;
    *) arch=x64 ;;
  esac
  for config_root in "$config" "$home/.config"; do
    for desktop_root in "$config_root"/ai.opencode.desktop*/cli; do
      [ -d "$desktop_root" ] || continue
      for candidate in "$desktop_root"/*-"$arch"/opencode-cli; do
        try_opencode "$candidate" && return 0
      done
    done
  done
  for mount in \
    "${APPDIR:-/nonexistent}" \
    "${TMPDIR:-/tmp}"/.mount_* \
    "${XDG_RUNTIME_DIR:-/nonexistent}"/.mount_*; do
    for candidate in \
      "$mount/resources/opencode-cli" \
      "$mount/usr/lib/opencode/resources/opencode-cli" \
      "$mount/usr/lib/opencode-desktop/resources/opencode-cli" \
      "$mount/opt/OpenCode/resources/opencode-cli" \
      "$mount/usr/share/opencode/resources/opencode-cli"; do
      try_opencode "$candidate" && return 0
    done
  done
  for candidate in \
    '/opt/OpenCode/resources/opencode-cli' \
    '/opt/OpenCode Beta/resources/opencode-cli' \
    '/opt/OpenCode Dev/resources/opencode-cli' \
    '/usr/lib/opencode/resources/opencode-cli' \
    '/usr/lib/opencode-desktop/resources/opencode-cli'; do
    try_opencode "$candidate" && return 0
  done
  return 1
}
try_opencode() {
  candidate=$1
  [ -x "$candidate" ] || return 1
  version=$("$candidate" --version 2>/dev/null | sed -nE 's/.*v?([0-9]+)\.([0-9]+)\.([0-9]+).*/\1 \2 \3/p' | head -n 1)
  set -- $version
  [ "${1:-}" = 2 ] || return 1
  { [ "${2:-0}" -gt 4 ] || { [ "${2:-0}" -eq 4 ] && [ "${3:-0}" -ge 3 ]; }; } || return 1
  printf '%s\n' "$candidate"
}
if ! find_opencode >/dev/null && ! command -v bun >/dev/null 2>&1; then
  echo 'Install OpenCode Desktop, the OpenCode CLI, or Bun first.' >&2
  exit 1
fi
asset=xcsync.js
dir="$HOME/.local/bin"
target="$dir/xcsync"
existing=$(command -v xcsync || true)
if [ -n "$existing" ] && [ "$existing" != "$target" ]; then
  echo "Found $existing. Run the downloaded bundle with bun xcsync.js instead." >&2
  exit 1
fi
for file in "$target" "$dir/$asset"; do
  if [ -e "$file" ] && ! grep -qxF "$(sha256sum "$file")" "$target.sha256" 2>/dev/null; then
    echo "Refusing to overwrite an unmanaged file at $file" >&2
    exit 1
  fi
done
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
base=https://github.com/bobandcomputers/xcsync/releases/latest/download
curl -fLsS "$base/$asset" -o "$tmp/$asset"
curl -fLsS "$base/SHA256SUMS" -o "$tmp/SHA256SUMS"
(cd "$tmp" && grep '  xcsync\.js$' SHA256SUMS | sha256sum -c -)
mkdir -p "$dir"
cat > "$tmp/xcsync" <<'EOF'
#!/bin/sh
set -eu
find_opencode() {
  if [ -n "${XCSYNC_OPENCODE_CLI:-}" ] && try_opencode "$XCSYNC_OPENCODE_CLI"; then return 0; fi
  candidate=$(command -v opencode 2>/dev/null || true)
  if [ -n "$candidate" ] && try_opencode "$candidate"; then return 0; fi
  home=${HOME:-$(pwd)}
  config=${XDG_CONFIG_HOME:-$home/.config}
  case "$(uname -m)" in
    aarch64|arm64) arch=arm64 ;;
    *) arch=x64 ;;
  esac
  for config_root in "$config" "$home/.config"; do
    for desktop_root in "$config_root"/ai.opencode.desktop*/cli; do
      [ -d "$desktop_root" ] || continue
      for candidate in "$desktop_root"/*-"$arch"/opencode-cli; do
        try_opencode "$candidate" && return 0
      done
    done
  done
  for mount in \
    "${APPDIR:-/nonexistent}" \
    "${TMPDIR:-/tmp}"/.mount_* \
    "${XDG_RUNTIME_DIR:-/nonexistent}"/.mount_*; do
    for candidate in \
      "$mount/resources/opencode-cli" \
      "$mount/usr/lib/opencode/resources/opencode-cli" \
      "$mount/usr/lib/opencode-desktop/resources/opencode-cli" \
      "$mount/opt/OpenCode/resources/opencode-cli" \
      "$mount/usr/share/opencode/resources/opencode-cli"; do
      try_opencode "$candidate" && return 0
    done
  done
  for candidate in \
    '/opt/OpenCode/resources/opencode-cli' \
    '/opt/OpenCode Beta/resources/opencode-cli' \
    '/opt/OpenCode Dev/resources/opencode-cli' \
    '/usr/lib/opencode/resources/opencode-cli' \
    '/usr/lib/opencode-desktop/resources/opencode-cli'; do
    try_opencode "$candidate" && return 0
  done
  return 1
}
try_opencode() {
  candidate=$1
  [ -x "$candidate" ] || return 1
  version=$("$candidate" --version 2>/dev/null | sed -nE 's/.*v?([0-9]+)\.([0-9]+)\.([0-9]+).*/\1 \2 \3/p' | head -n 1)
  set -- $version
  [ "${1:-}" = 2 ] || return 1
  { [ "${2:-0}" -gt 4 ] || { [ "${2:-0}" -eq 4 ] && [ "${3:-0}" -ge 3 ]; }; } || return 1
  printf '%s\n' "$candidate"
}
if opencode=$(find_opencode); then
  exec env BUN_BE_BUN=1 XCSYNC_OPENCODE_CLI="$opencode" "$opencode" "$0.js" "$@"
fi
bun=$(command -v bun 2>/dev/null || true)
[ -n "$bun" ] || { echo 'OpenCode Desktop, the OpenCode CLI, or Bun is no longer available.' >&2; exit 1; }
exec env BUN_BE_BUN=1 "$bun" "$0.js" "$@"
EOF
install -m 644 "$tmp/$asset" "$dir/$asset"
install -m 755 "$tmp/xcsync" "$target"
sha256sum "$target" "$dir/$asset" > "$target.sha256"
echo "Installed $target"
case ":$PATH:" in
  *":$dir:"*) echo 'Run xcsync to start.' ;;
  *) echo 'Add $HOME/.local/bin to PATH or run ~/.local/bin/xcsync.' ;;
esac
