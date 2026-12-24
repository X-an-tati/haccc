import json, os, subprocess as sp, sys, time
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

base = "http://127.0.0.1:8000"
cmd = ["docker", "compose", "-p", "qalqan-lab", "-f", "lab/compose.yaml"]

def compose(*args):
    sp.run([*cmd, *args], check=True)

def api(path):
    with urlopen(base + path, timeout=3) as response:
        return json.load(response)

def wait_nodes(b):
    target = dict.fromkeys("ABCDE", "live")
    target["B"] = b
    start = time.monotonic()
    last = None
    while time.monotonic() - start < 35:
        nodes = api("/api/status")["nodes"]
        if nodes != last:
            print(nodes, flush=True)
            last = nodes
        if nodes == target:
            print(f"B = {b} | {time.monotonic()-start:.1f} s", flush=True)
            return
        time.sleep(1)
    raise SystemExit(f"Timeout: expected {target}, received {last}")

def run():
    for name in ("qalqan.py", "backend/main.py", "lab/compose.yaml"):
        if not Path(name).is_file() or not Path(name).stat().st_size:
            raise SystemExit("Missing or empty: " + name + ". Install QALQAN 3.0 first.")
    try:
        health = api("/health")
    except URLError as exc:
        if not isinstance(exc.reason, ConnectionRefusedError):
            raise
        process = sp.Popen([sys.executable, "qalqan.py", "--no-browser", "--port", "8000"],
                           stdin=sp.DEVNULL, creationflags=getattr(sp, "CREATE_NEW_CONSOLE", 0))
        for _ in range(30):
            time.sleep(0.5)
            if process.poll() is not None:
                raise SystemExit("QALQAN exited. Run qalqan.py separately to see the error.")
            try:
                health = api("/health")
                break
            except URLError:
                continue
        else:
            raise SystemExit("QALQAN did not start on port 8000.")
    if (health.get("mode"), health.get("version"), health.get("status")) != ("synthetic_lab","3.0","ok"):
        raise SystemExit(f"Expected QALQAN 3.0 on port 8000. Check /health: {health}")
    print("QALQAN 3.0 |", base, flush=True)
    compose("up", "-d", "--no-recreate")
    compose("ps")
    wait_nodes("live")
    before = max((e["id"] for e in api("/api/signals")), default=0)
    print("Testing web (B). Keep this terminal open.", flush=True)
    try:
        compose("stop", "-t", "3", "web")
        wait_nodes("stale")
    finally:
        compose("start", "web")
    wait_nodes("live")
    events = [e["kind"] for e in reversed(api("/api/signals"))
              if e["node"] == "B" and e["id"] > before]
    if "lost" not in events or "restored" not in events[events.index("lost")+1:]:
        raise SystemExit("Signal log mismatch: " + str(events))
    print("SQLite | B lost -> restored")
    print("PASS | 5 live -> B stale -> 5 live |", base)

if __name__ == "__main__":
    if __file__ != "<stdin>":
        os.chdir(Path(__file__).resolve().parent)
    try:
        run()
    except (OSError, ValueError, KeyError, AttributeError, sp.CalledProcessError) as exc:
        raise SystemExit(f"QALQAN test stopped: {exc}") from None
