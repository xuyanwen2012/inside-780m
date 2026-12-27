#!/usr/bin/env bash
# Puts host.py and the runner on the machine with the Radeon 780M, into ~/inside-780m-host. Needs no root and does not
# use the GPU. The runner is compiled in the container image that gpu-counters/build.sh of radeon-780m has left there.
#
#   server/install_host.sh rocky-ryzen
set -euo pipefail
host=${1:?name of the machine}
here=$(dirname "$(realpath "$0")")
ssh "$host" mkdir -p inside-780m-host
scp -q "$here/host.py" "$here/runner.cpp" "$host:inside-780m-host/"
ssh "$host" 'cd ~/inside-780m-host && nice -n 19 podman run --rm --network=none --security-opt label=disable -v "$PWD:/work" -w /work \
  localhost/mesa-build:rocky10 g++ -std=c++20 -O2 -static-libstdc++ -static-libgcc -o runner runner.cpp -lvulkan && ls -l runner'
