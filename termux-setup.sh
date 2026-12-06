#!/data/data/com.termux/files/usr/bin/bash
# PocketCode one-time setup for Termux. Safe to run again.
set -e
echo "Setting up PocketCode terminal bridge..."
pkg update -y >/dev/null 2>&1 || true
pkg install -y python curl git clang rust nodejs >/dev/null 2>&1 || pkg install -y python curl
mkdir -p ~/.pocketcode ~/pocketcode ~/.termux/boot
curl -fsSL https://pocketcode.vercel.app/termux-server.py -o ~/.pocketcode/server.py
[ -s ~/.pocketcode/token ] || python - <<'PY' > ~/.pocketcode/token
import secrets; print(secrets.token_hex(4).upper())
PY
chmod 600 ~/.pocketcode/token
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
echo "Type it into PocketCode > Terminal > Connect Termux (only once)."
