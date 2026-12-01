# OpenAir KZ API Contract

## 1. Base URL

`/api/v1`

## 2. List Sensors

**Endpoint:** `GET /api/v1/sensors`

Returns the list of sensors with their locations and latest available measurements.

Example response:

```json
[
  {
    "sensor_id": "alm-001",
    "name": "Almaty Sensor 1",
    "lat": 43.2387,
    "lon": 76.9455,
    "pm25": 18.5,
    "pm10": 29.2,
    "timestamp": "2026-12-01T18:00:00Z"
  }
]
```

## 3. Latest Measurements

**Endpoint:** `GET /api/v1/measurements?limit=2000`

Returns the latest measurements.

Parameters:
- `limit` — maximum number of records.

## 4. Measurement History

**Endpoint:** `GET /api/v1/measurements`

Parameters:
- `sensor_id` — optional sensor ID.
- `from` — start date/time in ISO 8601 format.
- `to` — end date/time in ISO 8601 format.
- `limit` — maximum number of records.

If `sensor_id` is omitted, measurements for the entire network may be returned.

Example:

`/api/v1/measurements?sensor_id=alm-001&from=2026-12-01T00:00:00Z&to=2026-12-01T23:59:59Z&limit=5000`

## 5. Measurement Fields

Each measurement should contain:

- `sensor_id` — sensor identifier.
- `lat` — latitude.
- `lon` — longitude.
- `pm25` — PM2.5 value in µg/m³.
- `pm10` — PM10 value in µg/m³.
- `timestamp` — measurement date and time in ISO 8601 format.

## 6. Response Format

The API should return JSON.

Measurement responses should contain an array of measurement objects.

## 7. Error Handling

The API should use appropriate HTTP status codes.

- `200` — successful request.
- `400` — invalid request parameters.
- `404` — resource not found.
- `500` — internal server error.

## 8. Integration

The Frontend uses these endpoints to display sensor locations, air quality values, charts and measurement history.

This contract is intended to be agreed upon between Frontend and Backend before final integration.