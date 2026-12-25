"""Logging for the `app.*` loggers: one line per event, with the structured
fields passed as `extra=` appended as key=value pairs."""

import logging

_FORMAT = "%(asctime)s %(levelname)s %(name)s: %(message)s"
# Attributes every LogRecord has; anything else came from `extra=`.
_RECORD_ATTRIBUTES = set(vars(logging.makeLogRecord({}))) | {"message", "asctime"}


class KeyValueFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        line = super().format(record)
        extras = {
            key: value
            for key, value in vars(record).items()
            if key not in _RECORD_ATTRIBUTES
        }
        return line + "".join(
            f" {key}={value}" for key, value in sorted(extras.items())
        )


def configure_logging(level: str) -> None:
    """Send `app.*` logs to stderr. Safe to call more than once."""
    logger = logging.getLogger("app")
    logger.setLevel(level.upper())
    if not any(isinstance(h.formatter, KeyValueFormatter) for h in logger.handlers):
        handler = logging.StreamHandler()
        handler.setFormatter(KeyValueFormatter(_FORMAT))
        logger.addHandler(handler)
