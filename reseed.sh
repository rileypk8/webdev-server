#!/bin/sh
# run from webdev-server/. drops and reloads the kambaz collections from the seed files.
set -e
for c in users courses modules enrollments assignments; do
  mongoimport --db kambaz --collection "$c" --drop --jsonArray --maintainInsertionOrder --file "Kambaz/Database/$c.json"
done
