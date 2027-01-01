import logging
from typing import Annotated

from fastapi import Depends, FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.balances import router as balances_router
from app.bank_account import router as bank_account_router
from app.body_limit import BodyLimit
from app.db import get_session
from app.delete_account import router as delete_account_router
from app.errors import install_error_handlers
from app.expenses import router as expenses_router
from app.groups import router as groups_router
from app.invites import router as invites_router
from app.logs import install_log_redaction
from app.me import router as me_router
from app.monitoring import init_sentry
from app.payment_details import router as payment_details_router
from app.receipts import router as receipts_router
from app.settings import settings
from app.settlements import router as settlements_router

logger = logging.getLogger(__name__)
install_log_redaction()
init_sentry(settings.sentry_dsn.get_secret_value(), settings.sentry_environment)

app = FastAPI(title="Quittie API")
# Before CORS, so CORS wraps it and even a 500 gets the CORS headers.
install_error_handlers(app)
# Also inside CORS, so the browser can read a 413.
app.add_middleware(BodyLimit)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Retry-After"],  # so the web app can read it on a 429
)
app.include_router(me_router)
app.include_router(groups_router)
app.include_router(invites_router)
app.include_router(expenses_router)
app.include_router(balances_router)
app.include_router(bank_account_router)
app.include_router(delete_account_router)
app.include_router(settlements_router)
app.include_router(payment_details_router)
app.include_router(receipts_router)


@app.get("/health")
def health(response: Response, session: Annotated[Session, Depends(get_session)]) -> dict:
    """Return ok if the API runs and can reach the database, else 503."""
    try:
        session.execute(text("SELECT 1"))
    except SQLAlchemyError:
        logger.exception("Health check: database not reachable")
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "error"}
    return {"status": "ok"}
