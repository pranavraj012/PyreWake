#!/bin/sh
# tools/ashBoth.sh <tag> : ashLook for high and phone into shots_out/<tag>_high and <tag>_phone, with the stats in shots_out/<tag>_*.txt
tag=$1
node tools/ashLook.mjs shots_out/${tag}_high > shots_out/${tag}_high.txt 2>&1
TIER=phone W=844 H=390 PORT=5232 node tools/ashLook.mjs shots_out/${tag}_phone > shots_out/${tag}_phone.txt 2>&1
grep errors shots_out/${tag}_*.txt
