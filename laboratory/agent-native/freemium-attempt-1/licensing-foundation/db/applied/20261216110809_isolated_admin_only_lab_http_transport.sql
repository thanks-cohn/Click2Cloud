-- Test-only owner transport. Never exposed to Data API or customer roles.
create schema licensing_lab_http;
revoke all on schema licensing_lab_http from public,anon,authenticated,service_role;
create extension http with schema licensing_lab_http;
revoke all on all functions in schema licensing_lab_http from public,anon,authenticated,service_role;
revoke all on all tables in schema licensing_lab_http from public,anon,authenticated,service_role;
alter default privileges in schema licensing_lab_http revoke execute on functions from public,anon,authenticated,service_role;
