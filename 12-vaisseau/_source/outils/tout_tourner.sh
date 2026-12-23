#!/bin/bash
# tourne tous les plans, 3 à la fois : tout_tourner.sh <plan.json> <dossier> <indices...>
P=$1; D=$2; shift 2; printf '%s\n' "$@" | xargs -P 3 -I{} node outils/tourner.mjs $P $D images {}
