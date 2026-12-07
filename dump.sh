#!/bin/sh
# usage: ./dump.sh [-o dir] [collection...]
# run from webdev-server/. writes the named collections (default: all) as seed-format json into a new directory (default: dump/<timestamp>).
# copy the files you want to keep into Kambaz/Database/.
set -e
ALL="users courses modules enrollments assignments quizzes quizAttempts"
DB="${DB:-kambaz}"
dir="dump/$(date +%Y%m%d-%H%M%S)"
if [ "$1" = "-o" ]; then
  dir="$2"
  shift 2
fi
[ $# -eq 0 ] && set -- $ALL
for c in "$@"; do
  case " $ALL " in
    *" $c "*) ;;
    *) echo "unknown collection: $c (choose from: $ALL)" >&2; exit 1 ;;
  esac
done
if [ -e "$dir" ]; then
  echo "$dir already exists" >&2
  exit 1
fi
mkdir -p "$dir"
for c in "$@"; do
  mongoexport --quiet --db "$DB" --collection "$c" --jsonArray --pretty --sort '{_id: 1}' --out "$dir/$c.json"
done
echo "wrote $* to $dir"
