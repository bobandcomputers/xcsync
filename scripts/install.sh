#!/bin/sh
set -eu
command -v opencode >/dev/null || { echo 'Install OpenCode first.' >&2; exit 1; }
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
exec env BUN_BE_BUN=1 opencode --no-env-file --no-install --config=/dev/null "$0.js" "$@"
EOF
install -m 644 "$tmp/$asset" "$dir/$asset"
install -m 755 "$tmp/xcsync" "$target"
sha256sum "$target" "$dir/$asset" > "$target.sha256"
echo "Installed $target"
case ":$PATH:" in
  *":$dir:"*) echo 'Run xcsync to start.' ;;
  *) echo 'Add $HOME/.local/bin to PATH or run ~/.local/bin/xcsync.' ;;
esac
