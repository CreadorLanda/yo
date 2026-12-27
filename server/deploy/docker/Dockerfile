# --- build -----------------------------------------------------------
FROM golang:1.26-alpine AS build
WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

# --- the chess program that plays as Hélio, on its own (GPL-3) -------
FROM debian:bookworm-slim AS chess
RUN apt-get update && apt-get install -y --no-install-recommends stockfish

# --- runtime ---------------------------------------------------------
# With the C++ library, which the chess program needs.
FROM gcr.io/distroless/cc-debian12:nonroot
WORKDIR /app
COPY --from=build /out/api /app/api
COPY --from=chess /usr/games/stockfish /usr/games/stockfish
COPY --from=chess /usr/share/doc/stockfish/copyright /usr/share/doc/stockfish/copyright
USER nonroot:nonroot
EXPOSE 8080
ENTRYPOINT ["/app/api"]
