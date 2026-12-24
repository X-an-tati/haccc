# 🛡️ QALQAN 3.0

**Cybersecurity Risk Analysis & Defense Optimization**

Hackathon Edition · Securithon 2026

![Python](https://img.shields.io/badge/Python-3.13-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-green)
![Docker](https://img.shields.io/badge/Docker-Laboratory-blue)
![SQLite](https://img.shields.io/badge/Database-SQLite-lightgrey)
![Version](https://img.shields.io/badge/Version-3.0-success)

---

## 📌 О проекте

**QALQAN** — локальная система моделирования и анализа рисков информационной безопасности.

Проект позволяет визуализировать учебную сетевую инфраструктуру, оценивать риски, подбирать защитные мероприятия и анализировать их эффективность.

Разработано в рамках хакатона **Securithon**.

## 🚀 Основные возможности

| Модуль | Описание |
|---|---|
| Network Graph | Интерактивная визуализация инфраструктуры |
| Risk Score | Расчёт индекса риска от 0 до 100 |
| Defense Engine | Оптимизация защитных мероприятий |
| Before / After | Сравнение состояния до и после защиты |
| Live Monitoring | Мониторинг лабораторной среды |
| Event History | Журнал событий безопасности |
| Reports | Экспорт отчётов PDF и JSON |
| Offline Mode | Работа без интернета после установки |
| Localization | Русский и казахский языки |

## ⚙️ Технологический стек

| Компонент | Технологии |
|---|---|
| Backend | Python, FastAPI, Uvicorn |
| Frontend | HTML5, CSS3, JavaScript |
| Database | SQLite |
| Infrastructure | Docker, Docker Compose |
| Analytics | Теория графов, математическая оптимизация |
| Testing | Python unittest |

## 📥 Установка с нуля

### 1. Системные требования

- Windows 10/11.
- Python 3.11–3.13.
- Git.
- Docker Desktop с Docker Compose.
- Google Chrome или другой современный браузер.

Скачать необходимые программы:

- [Python](https://www.python.org/downloads/)
- [Git](https://git-scm.com/downloads)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

При установке Python необходимо отметить **Add Python to PATH**.

### 2. Клонирование репозитория

Откройте PowerShell:

```powershell
git clone https://github.com/X-an-tati/haccc.git
cd haccc
```

### 3. Создание виртуального окружения

```powershell
python -m venv .venv
```

### 4. Установка зависимостей

```powershell
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### 5. Запуск лабораторной среды

Запустите Docker Desktop и дождитесь его полной загрузки.

```powershell
docker compose -p qalqan-lab -f lab/compose.yaml up -d
```

### 6. Запуск приложения

```powershell
& .\.venv\Scripts\python.exe qalqan.py
```

Откройте приложение в браузере:

**http://127.0.0.1:8000**

---

## 🐳 Альтернативный запуск через Docker

Из корневой папки проекта:

```powershell
docker compose -p qalqan-lab -f lab/compose.yaml up -d
docker compose up -d --build
```

Не запускайте одновременно локальный и контейнерный backend.

## 🏗️ Архитектура системы

```mermaid
flowchart TD
    A[Web Interface] --> B[FastAPI Backend]
    B --> C[Graph Engine]
    B --> D[Risk Engine]
    B --> E[Defense Engine]
    B --> F[Monitoring]
    F --> G[Docker Laboratory]
    B --> H[(SQLite)]
    B --> I[PDF / JSON Reports]
```

## 🧠 Принцип работы

1. Система загружает модель инфраструктуры.
2. Формирует граф из узлов и связей.
3. Анализирует состояние модели.
4. Рассчитывает индекс риска.
5. Подбирает защитные мероприятия.
6. Сравнивает исходное и изменённое состояние.
7. Сохраняет события и формирует отчёт.

## 📊 Оценка риска

Индекс риска определяется количеством открытых путей в учебной модели.

| Открытые пути | Индекс риска |
|---|---:|
| 0 | 0/100 |
| 1 | 33/100 |
| 2 | 67/100 |
| 3 | 100/100 |

Индекс является математической метрикой учебного сценария, а не вероятностью реального взлома.

## 📂 Структура проекта

```text
QALQAN/
├── backend/
│   ├── core/
│   ├── routers/
│   ├── services/
│   ├── config.py
│   ├── database.py
│   └── main.py
├── frontend/
│   ├── css/
│   ├── js/
│   └── index.html
├── lab/
│   ├── scenarios/
│   └── compose.yaml
├── tests/
├── Dockerfile
├── compose.yaml
├── requirements.txt
├── qalqan.py
├── qalqan_check.py
├── qalqan_lab.py
├── HACKATHON.md
└── README.md
```

## 🧪 Тестирование

Запуск автоматических тестов:

```powershell
& .\.venv\Scripts\python.exe qalqan.py --test
```

Ранее полученный результат для QALQAN 3.0:

**26/26 тестов успешно пройдены.**

Проверка состояния API:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

Проверка лабораторного мониторинга:

```powershell
& .\.venv\Scripts\python.exe qalqan_lab.py
```

## 🎯 Демонстрация проекта

1. Открыть главную панель.
2. Продемонстрировать граф инфраструктуры.
3. Показать исходный индекс риска.
4. Выбрать защитный план.
5. Сравнить состояние до и после.
6. Продемонстрировать журнал событий.
7. Скачать итоговый отчёт.

## 🛑 Остановка проекта

Для остановки локального сервера нажмите `Ctrl+C` в его терминале.

Остановка лаборатории:

```powershell
docker compose -p qalqan-lab -f lab/compose.yaml down
```

Если backend запущен через Docker:

```powershell
docker compose down
```

## 🔒 Безопасность и ограничения

QALQAN предназначен для образовательных целей и работы с изолированной лабораторной инфраструктурой.

Система не осуществляет автоматическую защиту реальных сетей. Результаты анализа относятся к заданной математической модели.

## 🔮 Перспективы развития

- Интеграция с разрешёнными источниками данных.
- Расширение моделей инфраструктуры.
- Интеграция с SIEM-системами.
- Расширенная аналитика безопасности.
- Поддержка дополнительных языков.

---

**QALQAN 3.0 | Securithon 2026**

*Model. Analyze. Protect.*