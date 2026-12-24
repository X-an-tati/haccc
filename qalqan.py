"""QALQAN. Запуск сервера или автономных тестов проекта."""
import argparse
import os
import sys
import threading
import unittest
import webbrowser
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description="QALQAN 3.0")
    parser.add_argument("--test", action="store_true")
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=int(os.getenv("QALQAN_PORT", "8000")))
    args = parser.parse_args()
    if args.test:
        tests = Path(__file__).resolve().parent / "tests"
        suite = unittest.defaultTestLoader.discover(str(tests))
        if suite.countTestCases() == 0:
            raise SystemExit("No tests found")
        return 0 if unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful() else 1

    import uvicorn
    from backend.main import create_app
    application = create_app()
    url = f"http://127.0.0.1:{args.port}"
    print(f"QALQAN 3.0 | {url} | Ctrl+C", flush=True)
    if not args.no_browser:
        opener = threading.Timer(1.4, webbrowser.open, args=(url,))
        opener.daemon = True
        opener.start()
    uvicorn.run(application, host="127.0.0.1", port=args.port, access_log=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
