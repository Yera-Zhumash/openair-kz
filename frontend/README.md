# OpenAir KZ — Frontend

Веб-интерфейс на чистом HTML/CSS/JS (Leaflet + OpenStreetMap, Chart.js). Сборка не нужна.

## Запуск
```bash
python -m http.server 5500 --directory frontend   # открыть http://localhost:5500
```
Без бэкенда сайт показывает данные с пометкой **ДЕМО-ДАННЫЕ**. С бэкендом задайте `window.OPENAIR_API_BASE` в `config.js`
(или положите папку в `app/static` и отдавайте через FastAPI — тогда `API_BASE` оставить пустым).

## Что реализовано
Главная и дизайн · карта Алматы · маркеры датчиков с цветом по PM2.5 · карточки PM2.5/PM10 · цветовая шкала US EPA ·
графики 24ч/7д/30д · панель датчика (значения, мин/сред/макс за 24ч, экспорт CSV/JSON) · таблица с поиском и сортировкой · автообновление 60 с.

## Контракт с API (для Backend)
| Запрос | Ответ |
| --- | --- |
| `GET /api/v1/sensors` | `[{sensor_id, name, lat, lon}]` (можно сразу с `pm25, pm10, timestamp`) |
| `GET /api/v1/measurements?limit=2000` | последние измерения `[{sensor_id, lat, lon, pm25, pm10, timestamp}]` |
| `GET /api/v1/measurements?sensor_id=X&from=ISO&to=ISO` | история датчика; без `sensor_id` — по всей сети |

Ответ — массив либо `{items|measurements|sensors|data: [...]}`. Время — ISO 8601.
