#!/bin/sh
# Matching rustc and std are required even if Homebrew has the same version.
set -eu
mkdir -p .tools
cd .tools
export TMPDIR="$PWD"
for package in rustc-1.92.0-aarch64-apple-darwin rust-std-1.92.0-aarch64-apple-darwin rust-std-1.92.0-wasm32-unknown-unknown; do
  url=https://static.rust-lang.org/dist/$package.tar.xz
  curl -fsSLO "$url"
  curl -fsSL "$url.sha256" | shasum -a 256 -c -
  tar xf "$package.tar.xz"
done
cp -R rust-std-1.92.0-aarch64-apple-darwin/rust-std-aarch64-apple-darwin/lib/rustlib/aarch64-apple-darwin/lib rustc-1.92.0-aarch64-apple-darwin/rustc/lib/rustlib/aarch64-apple-darwin/
curl -fsSL https://github.com/wasm-bindgen/wasm-bindgen/releases/download/0.2.114/wasm-bindgen-0.2.114-aarch64-apple-darwin.tar.gz -o bind.gz
tar xzf bind.gz --strip-components=1
