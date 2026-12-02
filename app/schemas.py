from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_serializer


def _utc_iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:  # SQLite отдаёт время без пояса
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class MeasurementIn(BaseModel):
    """Тело POST /api/v1/measurements (от датчика). Если датчика ещё нет - он создаётся."""

    sensor_id: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_\-]+$")
    name: str | None = Field(default=None, max_length=100)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    pm25: float = Field(ge=0, le=1000)
    pm10: float = Field(ge=0, le=2000)
    timestamp: datetime | None = None  # если не указано - время сервера


class MeasurementOut(BaseModel):
    sensor_id: str
    lat: float
    lon: float
    pm25: float
    pm10: float
    timestamp: datetime

    @field_serializer("timestamp")
    def _ser_ts(self, v: datetime) -> str:
        return _utc_iso(v)


class SensorOut(BaseModel):
    sensor_id: str
    name: str
    lat: float
    lon: float
    pm25: float | None = None
    pm10: float | None = None
    timestamp: datetime | None = None

    @field_serializer("timestamp")
    def _ser_ts(self, v: datetime | None) -> str | None:
        return _utc_iso(v)
