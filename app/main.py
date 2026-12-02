import csv
import io
import json
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import database, models, schemas
from .database import Base, engine, get_db

app = FastAPI(title="OpenAir KZ API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # открытые данные; GET доступны всем
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    # По API_CONTRACT.md неверные параметры -> 400 (а не 422 по умолчанию)
    return JSONResponse(status_code=400, content={"detail": jsonable(exc.errors())})


def jsonable(errors):
    return [{"loc": list(e.get("loc", [])), "msg": e.get("msg", "")} for e in errors]


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(engine)


@app.get("/health")
def health():
    return {"status": "ok"}


def _aware(dt: datetime | None) -> datetime | None:
    if dt is not None and dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


# ---------- GET /api/v1/sensors ----------

@app.get("/api/v1/sensors", response_model=list[schemas.SensorOut])
def list_sensors(db: Session = Depends(get_db)):
    """Датчики + их последнее измерение (для карты)."""
    result = []
    for s in db.scalars(select(models.Sensor).order_by(models.Sensor.sensor_id)):
        last = db.scalar(
            select(models.Measurement)
            .where(models.Measurement.sensor_id == s.sensor_id)
            .order_by(models.Measurement.timestamp.desc())
            .limit(1)
        )
        item = schemas.SensorOut(sensor_id=s.sensor_id, name=s.name, lat=s.lat, lon=s.lon)
        if last:
            item.pm25, item.pm10, item.timestamp = last.pm25, last.pm10, last.timestamp
        result.append(item)
    return result


# ---------- GET /api/v1/measurements ----------

def _query(db: Session, sensor_id, date_from, date_to, limit):
    q = (
        select(models.Measurement, models.Sensor)
        .join(models.Sensor, models.Sensor.sensor_id == models.Measurement.sensor_id)
        .order_by(models.Measurement.timestamp.desc())
    )
    if sensor_id:
        q = q.where(models.Measurement.sensor_id == sensor_id)
    if date_from:
        q = q.where(models.Measurement.timestamp >= _aware(date_from))
    if date_to:
        q = q.where(models.Measurement.timestamp <= _aware(date_to))
    return [
        schemas.MeasurementOut(sensor_id=m.sensor_id, lat=s.lat, lon=s.lon,
                               pm25=m.pm25, pm10=m.pm10, timestamp=m.timestamp)
        for m, s in db.execute(q.limit(limit)).all()
    ]


@app.get("/api/v1/measurements", response_model=list[schemas.MeasurementOut])
def list_measurements(
    sensor_id: str | None = None,
    date_from: datetime | None = Query(None, alias="from"),
    date_to: datetime | None = Query(None, alias="to"),
    limit: int = Query(2000, ge=1, le=10000),
    db: Session = Depends(get_db),
):
    if sensor_id and not db.get(models.Sensor, sensor_id):
        raise HTTPException(404, "Sensor not found")
    return _query(db, sensor_id, date_from, date_to, limit)


# ---------- POST /api/v1/measurements (приём от датчиков) ----------

@app.post("/api/v1/measurements", response_model=schemas.MeasurementOut, status_code=201)
def add_measurement(
    data: schemas.MeasurementIn,
    db: Session = Depends(get_db),
    x_ingest_token: str = Header(default=""),
):
    token = os.environ.get("INGEST_TOKEN", database.INGEST_TOKEN)
    if not token:
        raise HTTPException(403, "Ingestion disabled: INGEST_TOKEN is not set")
    if not secrets.compare_digest(x_ingest_token, token):
        raise HTTPException(401, "Invalid ingest token")

    ts = _aware(data.timestamp) or datetime.now(timezone.utc)
    if ts > datetime.now(timezone.utc):
        raise HTTPException(400, "timestamp cannot be in the future")

    sensor = db.get(models.Sensor, data.sensor_id)
    if sensor is None:
        sensor = models.Sensor(sensor_id=data.sensor_id, name=data.name or data.sensor_id,
                               lat=data.lat, lon=data.lon)
        db.add(sensor)
    db.add(models.Measurement(sensor_id=data.sensor_id, pm25=data.pm25, pm10=data.pm10, timestamp=ts))
    db.commit()
    return schemas.MeasurementOut(sensor_id=sensor.sensor_id, lat=sensor.lat, lon=sensor.lon,
                                  pm25=data.pm25, pm10=data.pm10, timestamp=ts)


# ---------- GET /api/v1/export ----------

@app.get("/api/v1/export")
def export_data(
    format: str = Query("csv", pattern="^(csv|json)$"),
    sensor_id: str | None = None,
    date_from: datetime | None = Query(None, alias="from"),
    date_to: datetime | None = Query(None, alias="to"),
    db: Session = Depends(get_db),
):
    rows = [r.model_dump(mode="json") for r in _query(db, sensor_id, date_from, date_to, 100000)]
    if format == "json":
        return Response(json.dumps(rows, ensure_ascii=False), media_type="application/json",
                        headers={"Content-Disposition": "attachment; filename=openair_kz.json"})
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=["sensor_id", "lat", "lon", "pm25", "pm10", "timestamp"])
    w.writeheader()
    w.writerows(rows)
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": "attachment; filename=openair_kz.csv"})


# ---------- Сайт (frontend/) отдаётся тем же сервером ----------
# Должен быть последним, чтобы не перекрывать /api. В Dockerfile нужна строка: COPY frontend ./frontend
for _p in (Path(__file__).resolve().parent.parent / "frontend", Path("/srv/frontend")):
    if _p.is_dir():
        app.mount("/", StaticFiles(directory=_p, html=True), name="frontend")
        break
