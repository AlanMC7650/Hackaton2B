-- UrbanFlow TimescaleDB initialization: 1 isolated time-series database per microservice
CREATE DATABASE urbanflow_telemetria;
CREATE DATABASE urbanflow_congestion;
CREATE DATABASE urbanflow_analitica;

\connect urbanflow_telemetria
CREATE EXTENSION IF NOT EXISTS timescaledb;

\connect urbanflow_congestion
CREATE EXTENSION IF NOT EXISTS timescaledb;

\connect urbanflow_analitica
CREATE EXTENSION IF NOT EXISTS timescaledb;
