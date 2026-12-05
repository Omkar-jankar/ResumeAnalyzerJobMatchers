import logging
import os
from logging.handlers import RotatingFileHandler
from flask import Flask


def configure_logging(app: Flask) -> None:
    """Configure structured console and file logging without leaking secrets."""
    log_level_name = str(app.config.get("LOG_LEVEL", "INFO")).upper()
    log_level = getattr(logging, log_level_name, logging.INFO)

    formatter = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
    )

    root_logger = logging.getLogger()
    root_logger.setLevel(log_level)

    if not any(isinstance(h, logging.StreamHandler) for h in root_logger.handlers):
        console_handler = logging.StreamHandler()
        console_handler.setLevel(log_level)
        console_handler.setFormatter(formatter)
        root_logger.addHandler(console_handler)

    if not app.config.get("TESTING", False):
        log_file = app.config.get("LOG_FILE")
        if log_file:
            os.makedirs(os.path.dirname(log_file), exist_ok=True)
            if not any(
                isinstance(h, RotatingFileHandler) for h in root_logger.handlers
            ):
                file_handler = RotatingFileHandler(
                    log_file, maxBytes=2 * 1024 * 1024, backupCount=3
                )
                file_handler.setLevel(log_level)
                file_handler.setFormatter(formatter)
                root_logger.addHandler(file_handler)
