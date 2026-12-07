#!/bin/sh
# usage: ./reseed.sh [-d dir] [collection...]
# run from webdev-server/. drops the named collections (default: all) and reloads them from dir (default: Kambaz/Database).
set -e
ALL="users courses modules enrollments assignments quizzes quizAttempts"
DB="${DB:-kambaz}"
dir=Kambaz/Database
if [ "$1" = "-d" ]; then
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
for c in "$@"; do
  if [ -f "$dir/$c.json" ]; then
    mongoimport --db "$DB" --collection "$c" --drop --jsonArray --maintainInsertionOrder --file "$dir/$c.json"
  else
    # no file: the collection is emptied
    mongosh --quiet "$DB" --eval "db.getCollection('$c').drop()"
  fi
done
# the import drops the index that keeps attempt numbers unique
case " $* " in
  *" quizAttempts "*)
    mongosh --quiet "$DB" --eval 'db.quizAttempts.createIndex({ quiz: 1, user: 1, attempt: 1 }, { unique: true })' >/dev/null
    ;;
esac
