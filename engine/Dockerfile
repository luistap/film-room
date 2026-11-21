# The scheduled job on Railway (ops/README.md "Railway"). Deployed with
#   railway up ./engine --path-as-root --service tick
# It runs always-on: railway-worker starts railway-job every quarter hour.
# Snapshots go to the volume mounted at /data (FILMROOM_DATA).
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
COPY railway-job railway-worker ./

ENV PATH="/app/.venv/bin:$PATH" FILMROOM_DATA=/data
CMD ["sh", "/app/railway-worker"]
