import logging
from flask import Flask
from sqlalchemy.exc import SQLAlchemyError
from werkzeug.exceptions import HTTPException

from app.extensions import db
from app.utils.responses import error_response

logger = logging.getLogger(__name__)


def register_error_handlers(app: Flask) -> None:
    """Register global JSON error handlers to ensure clean, non-leaky responses."""

    @app.errorhandler(400)
    def bad_request(err):
        return error_response(
            "Bad request.",
            [getattr(err, "description", "Malformed request.")],
            400,
        )

    @app.errorhandler(401)
    def unauthorized(_err):
        return error_response("Authentication required.", [], 401)

    @app.errorhandler(403)
    def forbidden(_err):
        return error_response("Access forbidden.", [], 403)

    @app.errorhandler(404)
    def not_found(_err):
        return error_response("Resource not found.", [], 404)

    @app.errorhandler(405)
    def method_not_allowed(_err):
        return error_response("HTTP method not allowed.", [], 405)

    @app.errorhandler(413)
    def request_entity_too_large(_err):
        return error_response(
            "Uploaded file is too large.",
            ["File size exceeds the maximum allowed upload limit (5 MB)."],
            413,
        )

    @app.errorhandler(SQLAlchemyError)
    def database_error(err):
        db.session.rollback()
        logger.error("Database operation failed: %s", type(err).__name__)
        return error_response(
            "A database error occurred.",
            ["Unable to complete database operation."],
            500,
        )

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        return error_response(err.name, [err.description], err.code or 500)

    @app.errorhandler(Exception)
    def unexpected_error(err: Exception):
        logger.exception("Unhandled server exception: %s", type(err).__name__)
        return error_response(
            "Internal server error.",
            ["An unexpected error occurred."],
            500,
        )
