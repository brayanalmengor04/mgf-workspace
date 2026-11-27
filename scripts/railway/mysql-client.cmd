@echo off
docker run --rm -i --network host mysql:8.4 mysql %*