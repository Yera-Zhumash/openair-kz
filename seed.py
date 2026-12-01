"""Тестовые данные для Алматы: python -m app.seed"""
import random
from datetime import datetime, timedelta, timezone

from .database import Base, SessionLocal, engine
from .models import Measurement, Sensor

SENSORS = [
    ("alm-001", "Алмалинский район", 43.2567, 76.9286),
    ("alm-002", "Бостандыкский район", 43.2220, 76.9300),
    ("alm-003", "Ауэзовский район", 43.2290, 76.8480),
    ("alm-004", "Медеуский район", 43.2500, 77.0000),
    ("alm-005", "Турксибский район", 43.3200, 76.9600),
]


def main():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.query(Sensor).count():
            print("Данные уже есть, пропускаю")
            return
        now = datetime.now(timezone.utc)
        for sid, name, lat, lon in SENSORS:
            db.add(Sensor(sensor_id=sid, name=name, lat=lat, lon=lon))
            db.flush()
            base = random.uniform(20, 120)
            for h in range(24 * 30):  # 30 суток, раз в час - хватает для периодов 24ч/7д/30д
                pm25 = max(1.0, base + random.uniform(-25, 25))
                db.add(Measurement(sensor_id=sid, pm25=round(pm25, 1),
                                   pm10=round(pm25 * random.uniform(1.3, 1.8), 1),
                                   timestamp=now - timedelta(hours=h)))
        db.commit()
        print("Готово: 5 датчиков, по 720 измерений")


if __name__ == "__main__":
    main()
