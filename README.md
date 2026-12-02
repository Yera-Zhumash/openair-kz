# OpenAir KZ

**OpenAir KZ** is an open-data platform for monitoring air quality in Almaty, Kazakhstan.

The platform collects, stores and displays air quality measurements, including PM2.5 and PM10, from monitoring sensors.

## Features

- Display air quality information.
- View sensor locations on an interactive map.
- Monitor PM2.5 and PM10 measurements.
- View measurement history and charts.
- Export measurement data in CSV and JSON formats.
- Display air quality levels using the AQI scale.
- Provide demo data when the API is unavailable.

## Technologies

- **Frontend:** HTML, CSS, JavaScript, Leaflet, Chart.js.
- **Backend:** Python, FastAPI.
- **Database:** PostgreSQL.
- **Local development:** SQLite.
- **Deployment:** Docker Compose.

## Project Structure

```text
openair-kz/
├── app/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   └── seed.py
├── frontend/
├── test_api.py
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── .env.example
├── API_CONTRACT.md
├── architecture.md
└── INTEGRATION_TEST_PLAN.md
```

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/Yera-Zhumash/openair-kz.git
cd openair-kz
```

### 2. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 3. Run the backend

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 4. Open the application

- Website: http://127.0.0.1:8000/
- API documentation: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health

For local development, the backend supports SQLite when `DATABASE_URL` is not configured.

## Run Tests

```bash
python -m pytest test_api.py -v
```

## Docker Deployment

Docker Compose configuration is provided for running the application with PostgreSQL.

Before deployment:

1. Configure environment variables using `.env.example`.
2. Make sure Docker Desktop is installed and running.
3. Start the services:

```bash
docker compose up --build -d
```

## Documentation

- [Architecture](architecture.md)
- [API Contract](API_CONTRACT.md)
- [Integration Test Plan](INTEGRATION_TEST_PLAN.md)

## License

See the [LICENSE](LICENSE) and [LICENSE-DATA.md](LICENSE-DATA.md) files.