#!/bin/sh
# 3D-v1's own version stamp: stamps only 3d/index.html's CSS/JS links so browsers fetch fresh copies.
# Never touches v2/, V1 or anything outside 3d/. Run from anywhere: ./3d/bump-version.sh
cd "$(dirname "$0")" || exit 1
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(href=\"css/[a-z0-9]+\.css)[^\"]*\"#\1?v=$V\"#g; s#(src=\"js/[a-z0-9]+\.js)[^\"]*\"#\1?v=$V\"#g" index.html
echo "3D: stamped version $V"
