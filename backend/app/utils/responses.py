from typing import Any, List, Optional
from flask import jsonify


def success_response(
    message: str,
    data: Optional[Any] = None,
    status_code: int = 200,
):
    return (
        jsonify(
            {
                "success": True,
                "message": message,
                "data": {} if data is None else data,
            }
        ),
        status_code,
    )


def error_response(
    message: str,
    errors: Optional[List[str]] = None,
    status_code: int = 400,
):
    return (
        jsonify(
            {
                "success": False,
                "message": message,
                "errors": [] if errors is None else errors,
            }
        ),
        status_code,
    )
