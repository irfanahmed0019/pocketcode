#!/usr/bin/env python3
# PocketCode terminal bridge for Termux. Listens on 127.0.0.1 only. Needs a pairing token.
import os, sys, socket, threading, hashlib, base64, struct, select, json, pty, fcntl, termios, hmac, signal
HOME = os.path.expanduser("~")
DIR = os.path.join(HOME, ".pocketcode")
PORT = int(os.environ.get("POCKETCODE_PORT", "8765"))
ORIGINS = {"https://pocketcode.vercel.app"} | set(filter(None, os.environ.get("POCKETCODE_ORIGINS", "").split(",")))
TOKEN = open(os.path.join(DIR, "token")).read().strip()
SKIP = {"node_modules", ".git", "__pycache__", ".cache", ".next", "dist", "build", ".vercel"}
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

def read_exact(c, n):
    b = b""
    while len(b) < n:
        d = c.recv(n - len(b))
        if not d: raise EOFError
        b += d
    return b

def send_frame(c, op, data, lock):
    n = len(data)
    h = bytes([0x80 | op])
    if n < 126: h += bytes([n])
    elif n < 65536: h += bytes([126]) + struct.pack(">H", n)
    else: h += bytes([127]) + struct.pack(">Q", n)
    with lock: c.sendall(h + data)

def read_frame(c):
    b1, b2 = read_exact(c, 2)
    op = b1 & 0x0F
    n = b2 & 0x7F
    if n == 126: n = struct.unpack(">H", read_exact(c, 2))[0]
    elif n == 127: n = struct.unpack(">Q", read_exact(c, 8))[0]
    mask = read_exact(c, 4) if b2 & 0x80 else None
    d = read_exact(c, n) if n else b""
    if mask: d = bytes(x ^ mask[i % 4] for i, x in enumerate(d))
    return op, d

def handle(c):
    try:
        req = b""
        while b"\r\n\r\n" not in req:
            d = c.recv(4096)
            if not d: return
            req += d
            if len(req) > 16384: return
        head = req.split(b"\r\n\r\n")[0].decode("latin1")
        lines = head.split("\r\n")
        path = lines[0].split(" ")[1]
        hdr = {l.split(":", 1)[0].strip().lower(): l.split(":", 1)[1].strip() for l in lines[1:] if ":" in l}
        origin = hdr.get("origin", "")
        tok = ""
        if "token=" in path: tok = path.split("token=", 1)[1].split("&")[0]
        if origin not in ORIGINS or not hmac.compare_digest(tok, TOKEN) or "sec-websocket-key" not in hdr:
            c.sendall(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n"); return
        acc = base64.b64encode(hashlib.sha1((hdr["sec-websocket-key"] + WS_GUID).encode()).digest()).decode()
        c.sendall(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n" % acc).encode())
        work = os.path.join(HOME, "pocketcode"); os.makedirs(work, exist_ok=True)
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(work)
            for _s in (signal.SIGINT, signal.SIGQUIT, signal.SIGTSTP, signal.SIGTTIN, signal.SIGTTOU, signal.SIGHUP, signal.SIGPIPE):
                try: signal.signal(_s, signal.SIG_DFL)
                except Exception: pass
            env = dict(os.environ, TERM="xterm-256color", COLORTERM="truecolor")
            sh = os.environ.get("SHELL") or "/data/data/com.termux/files/usr/bin/bash"
            os.execvpe(sh, [sh, "-l"], env)
        lock = threading.Lock()
        alive = [True]
        send_frame(c, 1, b'{"t":"hello","v":2}', lock)
        def pump():
            try:
                while alive[0]:
                    r, _, _ = select.select([fd], [], [], 1)
                    if fd in r:
                        d = os.read(fd, 65536)
                        if not d: break
                        send_frame(c, 2, d, lock)
            except Exception: pass
            alive[0] = False
            try: send_frame(c, 8, b"", lock)
            except Exception: pass
        threading.Thread(target=pump, daemon=True).start()
        try:
            while alive[0]:
                op, d = read_frame(c)
                if op == 8: break
                if op == 9: send_frame(c, 10, d, lock); continue
                if op in (1, 2):
                    if op == 1 and d[:1] == b"{":
                        try: m = json.loads(d.decode())
                        except Exception: m = None
                        if m and m.get("t") == "resize":
                            fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", int(m["rows"]), int(m["cols"]), 0, 0)); continue
                        if m and m.get("t") == "write":
                            p = os.path.normpath(os.path.join(work, m["path"]))
                            if p.startswith(work + os.sep):
                                os.makedirs(os.path.dirname(p), exist_ok=True)
                                open(p, "wb").write(base64.b64decode(m["b64"]))
                                send_frame(c, 1, json.dumps({"t": "w", "p": m["path"], "m": int(os.stat(p).st_mtime * 1000)}).encode(), lock)
                            continue
                        if m and m.get("t") == "list":
                            base = os.path.normpath(os.path.join(work, m.get("dir", "")))
                            out = []
                            if base == work or base.startswith(work + os.sep):
                                for root, dirs, files in os.walk(base):
                                    dirs[:] = [x for x in dirs if x not in SKIP]
                                    for f in files:
                                        fp = os.path.join(root, f)
                                        try: st = os.stat(fp)
                                        except OSError: continue
                                        if st.st_size > 300000 or len(out) >= 1500: continue
                                        out.append([os.path.relpath(fp, base), int(st.st_mtime * 1000), st.st_size])
                            send_frame(c, 1, json.dumps({"t": "files", "dir": m.get("dir", ""), "files": out}).encode(), lock)
                            continue
                        if m and m.get("t") == "read":
                            p = os.path.normpath(os.path.join(work, m["path"]))
                            if p.startswith(work + os.sep) and os.path.isfile(p) and os.path.getsize(p) <= 300000:
                                send_frame(c, 1, json.dumps({"t": "file", "path": m["path"], "b64": base64.b64encode(open(p, "rb").read()).decode(), "m": int(os.stat(p).st_mtime * 1000)}).encode(), lock)
                            continue
                    os.write(fd, d)
        except Exception: pass
        alive[0] = False
        try: os.kill(pid, signal.SIGHUP)
        except Exception: pass
        try: os.close(fd)
        except Exception: pass
        try: os.waitpid(pid, 0)
        except Exception: pass
    except Exception:
        pass
    finally:
        try: c.close()
        except Exception: pass

def main():
    s = socket.socket()
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try: s.bind(("127.0.0.1", PORT))
    except OSError: sys.exit(0)  # already running
    s.listen(8)
    while True:
        c, _ = s.accept()
        threading.Thread(target=handle, args=(c,), daemon=True).start()

main()
