# OpenAir KZ Architecture

## System Overview

OpenAir KZ is a web platform for collecting, storing and displaying air quality data (PM2.5 and PM10) in Almaty.

## Architecture Diagram

```mermaid
flowchart TD
    A[Air Quality Sensors] -->|Measurements| B[FastAPI Backend]
    C[Frontend Website] -->|API Requests| B
    B -->|Store and Read Data| D[(PostgreSQL)]
    D --> B
    B -->|JSON Responses| C

    E[Docker Compose] -.-> B
    E -.-> D
```

## Components
- Frontend: Displays air quality information, maps, sensor locations and charts.
- Backend: Processes requests and provides data through the API using FastAPI.
- Database: PostgreSQL stores sensor information and air quality measurements.
- Sensors: Send PM2.5 and PM10 measurements to the platform.
- Docker Compose: Used to manage and run the application components.
## Data Flow
1. Sensors send air quality measurements to the Backend.
2. Backend validates and processes the incoming data.
3. Backend stores measurements in PostgreSQL.
4. Frontend requests data from the Backend API.
5. Backend retrieves data from the database.
6. Backend returns data to the Frontend.
7. Frontend displays the data on the map and charts.
## Deployment
Docker Compose is planned to manage the Backend and PostgreSQL services together.

The complete deployment configuration will be verified after all application components are integrated.