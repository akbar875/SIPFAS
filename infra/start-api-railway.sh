#!/bin/sh
set -eu

: "${SIPFAS_IDENTITIES_JSON:?set the sealed identities variable}"
: "${SIPFAS_FIELD_RESOURCES_JSON:?set the sealed field resources variable}"
: "${SIPFAS_DATABASE_CA_PEM:?set the Supabase CA variable}"

umask 077
private_dir=$(mktemp -d /tmp/sipfas-runtime.XXXXXX)

export INTERNAL_IDENTITIES_FILE="$private_dir/identities.json"
export FIELD_RESOURCES_FILE="$private_dir/field-resources.json"
export NODE_EXTRA_CA_CERTS="$private_dir/supabase-ca.crt"

printf '%s\n' "$SIPFAS_IDENTITIES_JSON" > "$INTERNAL_IDENTITIES_FILE"
printf '%s\n' "$SIPFAS_FIELD_RESOURCES_JSON" > "$FIELD_RESOURCES_FILE"
printf '%s\n' "$SIPFAS_DATABASE_CA_PEM" > "$NODE_EXTRA_CA_CERTS"
unset SIPFAS_IDENTITIES_JSON SIPFAS_FIELD_RESOURCES_JSON SIPFAS_DATABASE_CA_PEM

exec node apps/api-gateway/dist/main.js
