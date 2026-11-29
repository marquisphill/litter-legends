#!/bin/sh
# Run before each commit: stamps CSS/JS links with a new version so browsers fetch fresh copies.
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(href=\"css/style\.css)[^\"]*\"#\1?v=$V\"#; s#(src=\"js/[a-z]+\.js)[^\"]*\"#\1?v=$V\"#g" index.html archetypes.html demo.html cast.html
sed -i -E "s#(\"demo/demo\.(css|js))[^\"]*\"#\1?v=$V\"#g" demo.html
sed -i -E "s#(\"cast/cast\.(css|js))[^\"]*\"#\1?v=$V\"#g" cast.html
echo "Stamped version $V"
