# The scheduled job on Railway (ops/README.md "Railway"). Deployed with
#   ops/railway/deploy
# which builds from a staged copy of engine/ plus the two repo files the writer reads
# (contract/week_payload.schema.json, docs/preregistration/endpoint-2025.json), so a bare
# `railway up ./engine` fails at the COPY below instead of shipping a writer without them.
# It runs always-on: railway-worker starts railway-job every quarter hour, and (Nov 28)
# railway-start runs the add-a-league endpoint (filmroom serve) beside it.
# Snapshots and the writer's payload copies go to the volume at /data (FILMROOM_DATA).
FROM python:3.12-slim

# Kickoff and lock times are worked out in America/New_York.
RUN apt-get update \
    && apt-get install -y --no-install-recommends tzdata \
    && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.12.3 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never

WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY src ./src
RUN uv sync --frozen --no-dev
COPY railway-job railway-worker railway-start ./
COPY repo/contract/week_payload.schema.json ./repo/contract/
COPY repo/docs/preregistration/endpoint-2025.json ./repo/docs/preregistration/

ENV PATH="/app/.venv/bin:$PATH" FILMROOM_DATA=/data FILMROOM_REPO=/app/repo
CMD ["sh", "/app/railway-start"]
