# OpenAir KZ Integration Test Plan

## Purpose

This document describes the checks planned for verifying the integration of the Frontend, Backend and PostgreSQL database.

## Integration Checks

| ID | Test | Expected Result |
|---|---|---|
| IT-01 | Start application using Docker Compose | Services start successfully |
| IT-02 | Verify database connection | Backend connects to PostgreSQL |
| IT-03 | Request sensor list | API returns sensor data in JSON |
| IT-04 | Request latest measurements | API returns measurement records |
| IT-05 | Request measurement history | API returns historical data |
| IT-06 | Load data in Frontend | Dashboard displays API data |
| IT-07 | Display sensors on map | Sensor markers appear at correct locations |
| IT-08 | Display measurement chart | Chart displays PM2.5 and PM10 data |
| IT-09 | Test unavailable API | Frontend handles API failure appropriately |
| IT-10 | Verify environment configuration | Application uses environment variables without exposing secrets |

## Testing Status

These checks are planned and will be executed after the Backend and application components are integrated.

## Conclusion

The integration tests will help verify that the Frontend, Backend and database work together correctly and that the main application features function as expected.