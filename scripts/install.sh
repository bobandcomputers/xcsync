#!/bin/sh
set -eu
case "$(uname -sm)" in
  'Linux x86_64') asset=xcsync-linux-x64 ;;
  'Linux aarch64'|'Linux arm64') asset=xcsync-linux-arm64 ;;
  *) echo 'Supported platforms are Linux x64 and arm64.' >&2; exit 1 ;;
esac
dir="$HOME/.local/bin"
target="$dir/xcsync"
existing=$(command -v xcsync || true)
if [ -n "$existing" ] && [ "$existing" != "$target" ]; then
  echo "Found $existing. Download the portable binary under a different name." >&2
  exit 1
fi
if [ -e "$target" ] && ! grep -qxF "$(sha256sum "$target")" "$target.sha256" 2>/dev/null; then
  echo "Refusing to overwrite an unmanaged file at $target" >&2
  exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
base=https://github.com/bobandcomputers/xcsync/releases/latest/download
curl -fLsS "$base/$asset" -o "$tmp/$asset"
curl -fLsS "$base/SHA256SUMS" -o "$tmp/SHA256SUMS"
(cd "$tmp" && grep "  $asset\$" SHA256SUMS | sha256sum -c -)
mkdir -p "$dir"
install -m 755 "$tmp/$asset" "$target"
sha256sum "$target" > "$target.sha256"
echo "Installed $target"
case ":$PATH:" in
  *":$dir:"*) echo 'Run xcsync to start.' ;;
  *) echo 'Add $HOME/.local/bin to PATH or run ~/.local/bin/xcsync.' ;;
esac
