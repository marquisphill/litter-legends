#!/bin/sh
# Run before each commit: stamps CSS/JS links with a new version so browsers fetch fresh copies.
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(href=\"css/style\.css)[^\"]*\"#\1?v=$V\"#; s#(src=\"js/[a-z]+\.js)[^\"]*\"#\1?v=$V\"#g" archetypes.html demo.html cast.html  # index.html (V1) is frozen since 2026-11-29: not stamped any more
sed -i -E "s#(\"demo/demo\.(css|js))[^\"]*\"#\1?v=$V\"#g" demo.html
sed -i -E "s#(\"cast/cast\.(css|js))[^\"]*\"#\1?v=$V\"#g" cast.html
# V2 (the reskinned copy of the game in v2/)
sed -i -E "s#(href=\"css/style\.css)[^\"]*\"#\1?v=$V\"#; s#(src=\"js/[a-z]+\.js)[^\"]*\"#\1?v=$V\"#g" v2/index.html
# 3D characters prototype (proto3d/): the page's CSS/JS and the module it imports
sed -i -E "s#(\"(proto3d\.css|cat3d\.js))[^\"]*\"#\1?v=$V\"#g" proto3d/index.html
sed -i -E "s#('\./characters3d\.js)[^']*'#\1?v=$V'#" proto3d/cat3d.js
echo "Stamped version $V"
