// Настройки фронтенда. Пустой API_BASE = тот же origin (FastAPI отдаёт и API, и сайт).
// Для отдельного запуска: window.OPENAIR_API_BASE = 'http://localhost:8000';
window.OPENAIR_API_BASE = '';
// true  — если API недоступен, показываем демо-данные (с явной пометкой)
window.OPENAIR_DEMO_FALLBACK = true;
