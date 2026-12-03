#!/bin/sh
# 3D-v1's own version stamp: stamps only 3d/index.html's CSS/JS links so browsers fetch fresh copies.
# (also map.html, the new map's sandbox)
# Never touches v2/, V1 or anything outside 3d/. Run from anywhere: ./3d/bump-version.sh
cd "$(dirname "$0")" || exit 1
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(href=\"css/[a-z0-9]+\.css)[^\"]*\"#\1?v=$V\"#g; s#(src=\"js/[a-z0-9]+\.js)[^\"]*\"#\1?v=$V\"#g" index.html map.html
# module imports inside js/ too (yard3d, room3d, kitten3d), so a fix in one of them isn't stuck in a browser's cache.
# Every file must name a module with the same stamp, or the browser loads two copies of it.
sed -i -E "s#(from '\./[a-z0-9]+\.js)[^']*'#\1?v=$V'#g" js/*.js
echo "3D: stamped version $V"
