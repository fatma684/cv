-- Run once as the postgres superuser (pgAdmin Query Tool, or: psql -U postgres -f scripts/local-db-setup.sql)
CREATE ROLE career_user LOGIN CREATEDB PASSWORD 'a2ae41aa2ebedc79ef161655625c429cb1d0317e4d46952db7ae3501d064f60e';
CREATE DATABASE career_assistant OWNER career_user;
