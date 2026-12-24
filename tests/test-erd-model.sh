#!/usr/bin/env bash
# ERD model validation: every valid fixture passes, every invalid fixture fails with its message.
set -u
. "$(dirname "$0")/lib.sh"
model_suite erd erd .erd.json

expect duplicate-column 'entity "order": duplicate column "id"'
expect unknown-entity 'unknown entity "customer" in "to"'
expect unknown-cardinality 'fromCard "many" is not allowed; use one of: 1, 0..1, 1..*, 0..*'
expect unknown-kind 'kind "weak" is not allowed; use one of: owned, referenced'
expect unknown-column 'unknown column "b_id" in entity "a"'
expect seventeen-groups '17 groups, at most 16 are allowed'
expect seventeen-groups 'merge groups or split the diagram'
expect markup-field 'unknown field "style"'
expect markup-field 'unknown field "x"'
expect markup-in-text 'contains markup'
expect nullable-text 'entity "order", column "paid_at": nullable must be true or false'

# the complete example in the type's reference is a valid model
example_is_valid skills/erd/references/model.md

# the default kind is documented as referenced
python3 -I - "$PLUGIN/skills/erd/scripts" <<'PY' || fail "skills/erd/scripts/erd_model.py" "DEFAULT_KIND is not referenced"
import sys
sys.path.insert(0, sys.argv[1])
import erd_model
sys.exit(0 if erd_model.DEFAULT_KIND == "referenced" and erd_model.validate({"title": "t"}) else 1)
PY

finish test-erd-model
