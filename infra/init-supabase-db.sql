\set ON_ERROR_STOP on
\getenv migrator_password SIPFAS_MIGRATION_PASSWORD
\getenv app_password SIPFAS_RUNTIME_PASSWORD

BEGIN;

CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

CREATE ROLE sipfas_migrator LOGIN PASSWORD :'migrator_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE sipfas_app LOGIN PASSWORD :'app_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;

GRANT sipfas_migrator TO CURRENT_USER;
CREATE SCHEMA sipfas AUTHORIZATION sipfas_migrator;
REVOKE ALL ON SCHEMA sipfas FROM PUBLIC, anon, authenticated, service_role;

ALTER ROLE sipfas_migrator SET search_path TO sipfas, extensions;
ALTER ROLE sipfas_app SET search_path TO sipfas, extensions;
GRANT USAGE ON SCHEMA extensions TO sipfas_migrator, sipfas_app;
GRANT USAGE ON SCHEMA sipfas TO sipfas_app;

ALTER DEFAULT PRIVILEGES FOR ROLE sipfas_migrator IN SCHEMA sipfas
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO sipfas_app;
ALTER DEFAULT PRIVILEGES FOR ROLE sipfas_migrator IN SCHEMA sipfas
  GRANT USAGE, SELECT ON SEQUENCES TO sipfas_app;

COMMIT;
