"""Проверка фонового обнаружения E6 в учебном QALQAN.

Положите рядом с qalqan.py. Запустите сервер, перекройте исходные пути,
закройте все вкладки панели и выполните python qalqan_check.py.
Никаких HTTP-запросов. Журнал SQLite открывается только для чтения.
Готовый результат остаётся в модели до применения защиты в панели.
"""
import json
import sqlite3
import sys
import tempfile
import time
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "qalqan_data"
READY = {"E1": True, "E2": True, "E3": True, "E4": True, "E5": False, "E6": False}


def check(folder=ROOT, timeout=120):
    model = folder / "model.json"
    database = folder / "events.sqlite3"
    if not model.is_file() or not database.is_file():
        raise SystemExit("Сохраните скрипт рядом с qalqan.py и запустите сервер QALQAN.")
    original = model.read_bytes()
    flags = json.loads(original.decode("utf-8-sig"))
    if flags != READY or any(type(x) is not bool for x in flags.values()):
        raise SystemExit("Файл не изменён. Нажмите «Сбросить», затем «Применить и проверить». Закройте вкладки панели и повторите.")
    with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=1)) as db:
        prev = db.execute("SELECT id, new_count, snapshot FROM events ORDER BY id DESC LIMIT 1").fetchone()
        if not prev or prev[1] != 0 or json.loads(prev[2]) != flags:
            raise SystemExit("Модель и журнал расходятся. Файл не изменён. Проверьте сервер.")
        updated = {**flags, "E6": True}
        with tempfile.NamedTemporaryFile(dir=folder, delete=False) as temp:
            temp.write((json.dumps(updated, indent=2) + "\n").encode())
        staging = Path(temp.name)
        try:
            if model.read_bytes() != original:
                raise SystemExit("Модель уже изменилась. Тест остановлен.")
            start = time.perf_counter()
            staging.replace(model)
        finally:
            staging.unlink(missing_ok=True)
        print("QALQAN | E6 включена в учебной модели. Ожидаю запись в журнале...", flush=True)
        while True:
            row = db.execute("""SELECT id,kind,changed,old_count,new_count,snapshot
                                FROM events WHERE id>? ORDER BY id LIMIT 1""", (prev[0],)).fetchone()
            elapsed = time.perf_counter() - start
            if row:
                if row[1:5] != ("external", "E6", 0, 1) or json.loads(row[5]) != updated:
                    raise SystemExit("Во время теста было другое изменение. Повторите с исходного состояния.")
                if elapsed <= timeout:
                    print(f"PASS | E6 | 0 -> 1 | {elapsed:.2f} с | запись #{row[0]}")
                    print("Откройте панель и нажмите «Применить и проверить», чтобы вернуться к нулю.")
                    return
            if elapsed >= timeout:
                raise SystemExit("За отведённое время событие не подтверждено. E6 оставлена в модели. Проверьте сервер и журнал.")
            time.sleep(0.05)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
    try:
        check()
    except (ValueError, OSError, sqlite3.Error) as exc:
        raise SystemExit(f"Проверьте файлы модели и журнала: {exc}") from None
