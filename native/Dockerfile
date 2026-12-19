FROM node:24-bookworm-slim AS node
FROM rust:1.88-slim-bookworm
COPY --from=node /usr/local/bin/node /usr/local/bin/node
RUN apt-get update && apt-get install -y --no-install-recommends git time gcc-mingw-w64-x86-64-posix && rm -rf /var/lib/apt/lists/*
RUN rustup target add x86_64-pc-windows-gnu
WORKDIR /project
