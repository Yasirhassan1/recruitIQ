from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import API_V1_PREFIX, Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.storage.supabase import SupabaseStorage


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build the FastAPI application. Tests pass custom settings to isolate config."""
    settings = settings or get_settings()
    configure_logging(settings.log_level)

    storage = SupabaseStorage(
        base_url=str(settings.supabase_url),
        service_key=settings.supabase_service_key.get_secret_value(),
        bucket=settings.resume_bucket,
        timeout=settings.storage_timeout_seconds,
    )

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        storage.close()

    app = FastAPI(title=settings.app_name, lifespan=lifespan)
    app.state.settings = settings
    app.state.file_storage = storage
    # Order matters: middleware added later wraps earlier middleware, so CORS
    # must come after the error handlers to also decorate error responses.
    register_exception_handlers(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(api_router, prefix=API_V1_PREFIX)
    return app


app = create_app()
