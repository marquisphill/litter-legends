#!/bin/sh
# Run before each commit: stamps CSS/JS links with a new version so browsers fetch fresh copies.
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(href=\"css/style\.css)[^\"]*\"#\1?v=$V\"#; s#(src=\"js/[a-z]+\.js)[^\"]*\"#\1?v=$V\"#g" index.html archetypes.html
echo "Stamped version $V"
