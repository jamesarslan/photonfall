FROM rust:1-bookworm AS engine
WORKDIR /work
RUN rustup target add wasm32-unknown-unknown
COPY Cargo.toml Cargo.lock ./
COPY src/lib.rs src/server.rs ./src/
RUN cargo build --locked --release --bin photonfall && cargo build --locked --release --lib --target wasm32-unknown-unknown

FROM node:24-bookworm-slim AS web
WORKDIR /work
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY src ./src
COPY public ./public
COPY --from=engine /work/target/wasm32-unknown-unknown/release/photonfall.wasm ./src/rays.wasm
COPY index.html tsconfig.json vite.config.ts ./
RUN ./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/vite build

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=engine /work/target/release/photonfall /usr/local/bin/photonfall
COPY --from=web /work/dist ./dist
ENV PHOTONFALL_BIND=0.0.0.0:8316
EXPOSE 8316
USER 65532:65532
ENTRYPOINT ["photonfall"]
