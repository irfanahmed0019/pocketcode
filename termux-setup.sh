#!/data/data/com.termux/files/usr/bin/bash
# PocketCode one-time setup for Termux. Safe to run again.
set -e
echo "Setting up PocketCode terminal bridge..."
pkg update -y >/dev/null 2>&1 || true
pkg install -y python curl git clang rust nodejs >/dev/null 2>&1 || pkg install -y python curl
mkdir -p ~/.pocketcode ~/pocketcode ~/.termux/boot
# --- sudo and Ubuntu helpers (free, no root needed) ---
BIN="${PREFIX:-/data/data/com.termux/files/usr}/bin"
cat > "$BIN/sudo" <<'SUDO'
#!/data/data/com.termux/files/usr/bin/bash
# PocketCode sudo: Termux has no root, so this runs the command as your normal user.
# Termux's own apt/pkg already install packages without root.
case "$1" in -i|-s) shift; exec bash -l;; esac
while [ "${1#-}" != "$1" ] && [ -n "$1" ]; do shift; done
[ -z "$1" ] && { echo "usage: sudo <command>"; exit 1; }
if [ "$1" = apt ] || [ "$1" = apt-get ]; then
  sub="$2"; shift
  case "$sub" in install) shift; pk=""; for p in "$@"; do case "$p" in build-essential) pk="$pk clang make";; python3|python3-pip) pk="$pk python";; -y|--yes) ;; *) pk="$pk $p";; esac; done; exec pkg install -y $pk;; esac
  exec pkg "$@" 2>/dev/null || exec apt "$@"
fi
exec "$@"
SUDO
chmod +x "$BIN/sudo"
for D in ubuntu debian; do
cat > "$BIN/$D" <<UBU
#!/data/data/com.termux/files/usr/bin/bash
# PocketCode: a real $D (proot, fake root) with your projects at /root/pocketcode.
command -v proot-distro >/dev/null || pkg install -y proot-distro
if ! proot-distro list 2>/dev/null | grep -A2 "$D" | grep -qi installed; then
  echo "First run: installing $D (a few minutes, a few hundred MB)..."
  proot-distro install $D || exit 1
  proot-distro login $D -- bash -c "apt update && apt install -y sudo build-essential curl git" || true
fi
rel=""; case "\$PWD" in "\$HOME"/pocketcode*) rel="\${PWD#\$HOME/pocketcode}";; esac
exec proot-distro login $D --shared-tmp --bind "\$HOME/pocketcode:/root/pocketcode" --work-dir "/root/pocketcode\$rel"
UBU
chmod +x "$BIN/$D"
done

curl -fsSL https://pocketcode.vercel.app/termux-server.py -o ~/.pocketcode/server.py
[ -s ~/.pocketcode/token ] || python - <<'PY' > ~/.pocketcode/token
import secrets; print(secrets.token_hex(4).upper())
PY
chmod 600 ~/.pocketcode/token
pkill -f .pocketcode/server.py >/dev/null 2>&1 || true
sleep 1
START='pgrep -f .pocketcode/server.py >/dev/null || (nohup python ~/.pocketcode/server.py >/dev/null 2>&1 &)'
grep -q 'pocketcode/server.py' ~/.bashrc 2>/dev/null || echo "$START" >> ~/.bashrc
printf '#!/data/data/com.termux/files/usr/bin/sh\ntermux-wake-lock\n%s\n' "$START" > ~/.termux/boot/pocketcode.sh
chmod +x ~/.termux/boot/pocketcode.sh
command -v termux-wake-lock >/dev/null && termux-wake-lock || true
eval "$START"
sleep 1
echo
echo "Done. Your PocketCode pairing code:"
echo
echo "    $(cat ~/.pocketcode/token)"
echo
echo "Extras: type  sudo <command>  for a root-style command, or  debian  /  ubuntu  for a full Debian or Ubuntu."
echo
echo "Type it into PocketCode > Terminal > Connect Termux (only once)."
