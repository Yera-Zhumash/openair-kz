import os

os.environ["DATABASE_URL"] = "sqlite:///./test.db"
os.environ["INGEST_TOKEN"] = "test-token"

import pytest
from fastapi.testclient import TestClient

from app.database import Base, engine
from app.main import app

TOKEN = {"X-Ingest-Token": "test-token"}
BODY = {"sensor_id": "alm-001", "name": "Almaty Sensor 1", "lat": 43.2387, "lon": 76.9455, "pm25": 18.5, "pm10": 29.2}


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as c:
        yield c


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_ingest_requires_token(client):
    assert client.post("/api/v1/measurements", json=BODY).status_code == 401


def test_ingest_creates_sensor_and_latest(client):
    assert client.post("/api/v1/measurements", json=BODY, headers=TOKEN).status_code == 201
    s = client.get("/api/v1/sensors").json()
    assert s[0]["sensor_id"] == "alm-001" and s[0]["pm25"] == 18.5
    assert s[0]["timestamp"].endswith("Z")


def test_history_filters(client):
    for v in (10, 20, 30):
        client.post("/api/v1/measurements", json={**BODY, "pm25": v}, headers=TOKEN)
    r = client.get("/api/v1/measurements", params={"sensor_id": "alm-001", "limit": 2})
    assert len(r.json()) == 2
    assert set(r.json()[0]) == {"sensor_id", "lat", "lon", "pm25", "pm10", "timestamp"}


def test_unknown_sensor_404(client):
    assert client.get("/api/v1/measurements", params={"sensor_id": "nope"}).status_code == 404


def test_invalid_params_400(client):
    assert client.get("/api/v1/measurements", params={"limit": "abc"}).status_code == 400
    bad = client.post("/api/v1/measurements", json={**BODY, "pm25": -1}, headers=TOKEN)
    assert bad.status_code == 400


def test_export(client):
    client.post("/api/v1/measurements", json=BODY, headers=TOKEN)
    assert client.get("/api/v1/export?format=csv").text.startswith("sensor_id,lat,lon,pm25,pm10,timestamp")
    assert len(client.get("/api/v1/export?format=json").json()) == 1
