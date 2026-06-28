from contextlib import asynccontextmanager
import structlog
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse, PlainTextResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

import core.logger  # noqa: F401 — side-effect: configures structlog at startup
from config import settings

log = structlog.get_logger()


# ── Body size limit middleware ─────────────────────────────────────────────────

class BodySizeLimitMiddleware(BaseHTTPMiddleware):
    """
    Rejects requests whose Content-Length exceeds MAX_BODY_BYTES before the body
    is read or parsed. Defence-in-depth: the Next.js proxy also enforces this.
    """

    def __init__(self, app: ASGIApp, max_bytes: int) -> None:
        super().__init__(app)
        self._max_bytes = max_bytes

    async def dispatch(self, request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > self._max_bytes:
                    log.warning(
                        "request.body_too_large",
                        content_length=content_length,
                        limit=self._max_bytes,
                    )
                    return PlainTextResponse(
                        "Request body too large",
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    )
            except ValueError:
                pass  # malformed Content-Length — let FastAPI handle it
        return await call_next(request)


# ── Application ───────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("islamic_qa_api.starting")
    yield
    log.info("islamic_qa_api.stopping")


app = FastAPI(
    title="Islamic Q&A API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(BodySizeLimitMiddleware, max_bytes=settings.MAX_BODY_BYTES)

# Import routers after app is created to avoid circular imports
from routers import ask, health, metrics  # noqa: E402

app.include_router(ask.router, prefix="/api")
app.include_router(health.router, prefix="/api")
app.include_router(metrics.router, prefix="/api")


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    from monitoring.errors import capture_exception
    log.error("unhandled_exception", path=str(request.url), error=str(exc))
    capture_exception(exc, context={"path": str(request.url), "method": request.method})
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"error": "حدث خطأ أثناء معالجة طلبك. يُرجى المحاولة مرة أخرى."},
    )
