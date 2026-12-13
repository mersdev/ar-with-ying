#!/bin/sh
set -eu
mkdir -p .tools
export CARGO_HOME="$PWD/.tools/cargo" TMPDIR="$PWD/.tools" PATH="$PWD/.tools:$PATH"
std="$PWD/.tools/rust-std-1.92.0-wasm32-unknown-unknown/rust-std-wasm32-unknown-unknown"
if test -d "$std"; then
  export RUSTC="$PWD/.tools/rustc-1.92.0-aarch64-apple-darwin/rustc/bin/rustc"
  export CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_RUSTFLAGS="--sysroot=$std"
  export CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_LINKER="$PWD/.tools/rustc-1.92.0-aarch64-apple-darwin/rustc/lib/rustlib/aarch64-apple-darwin/bin/rust-lld"
fi
for mode in scalar simd; do
  if test "$mode" = simd; then
    export CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_RUSTFLAGS="${CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_RUSTFLAGS:-} -Ctarget-feature=+simd128"
  fi
  cargo build -p ying-wasm --release --target wasm32-unknown-unknown
  wasm-bindgen target/wasm32-unknown-unknown/release/ying_wasm.wasm --out-dir packages/sdk/wasm/$mode --target web
done
