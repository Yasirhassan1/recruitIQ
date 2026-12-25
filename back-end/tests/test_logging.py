import logging

import pytest

from app.core.logging import KeyValueFormatter, configure_logging


def _record(**extra: object) -> logging.LogRecord:
    record = logging.makeLogRecord(
        {"name": "app.test", "levelname": "ERROR", "msg": "Storage request rejected"}
    )
    for key, value in extra.items():
        setattr(record, key, value)
    return record


def test_appends_extra_fields_as_sorted_key_value_pairs() -> None:
    formatter = KeyValueFormatter("%(levelname)s %(name)s: %(message)s")

    line = formatter.format(_record(status_code=404, method="POST"))

    assert line == (
        "ERROR app.test: Storage request rejected method=POST status_code=404"
    )


def test_plain_records_are_unchanged() -> None:
    formatter = KeyValueFormatter("%(message)s")

    assert formatter.format(_record()) == "Storage request rejected"


@pytest.fixture
def app_logger():
    logger = logging.getLogger("app")
    saved = (logger.level, list(logger.handlers))
    yield logger
    logger.setLevel(saved[0])
    logger.handlers[:] = saved[1]


def test_configure_logging_installs_one_handler_and_sets_the_level(
    app_logger: logging.Logger,
) -> None:
    app_logger.handlers.clear()

    configure_logging("debug")
    configure_logging("warning")

    assert len(app_logger.handlers) == 1
    assert isinstance(app_logger.handlers[0].formatter, KeyValueFormatter)
    assert app_logger.level == logging.WARNING


def test_app_logs_reach_stderr_with_their_fields(
    app_logger: logging.Logger, capsys: pytest.CaptureFixture[str]
) -> None:
    app_logger.handlers.clear()
    configure_logging("INFO")

    logging.getLogger("app.storage.supabase").error(
        "Storage request rejected", extra={"status_code": 404}
    )

    assert "Storage request rejected status_code=404" in capsys.readouterr().err
