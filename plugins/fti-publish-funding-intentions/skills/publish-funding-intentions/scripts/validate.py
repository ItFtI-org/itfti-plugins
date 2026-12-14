"""Check a publisher draft against the schemas bundled with this skill."""

import argparse
from datetime import date, datetime
from importlib.metadata import version
import json
from pathlib import Path
import re
from urllib.parse import urlsplit


SCHEMAS = Path(__file__).resolve().parent.parent / "schemas"
MODES = {
    "manifest": "fti-manifest-0.1.json",
    "needs": "fti-needs-0.1.json",
}
COMMON_GRANTS = "https://commongrants.org/schemas/yaml/versions/v0.5.0/"
NOT_CHECKED = [
    "Invented content",
    "Requirement-ID and carrier uniqueness",
    "Version strictness",
    "Intake conflicts",
]

DATE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
DATE_TIME = re.compile(
    rf"{DATE.pattern}T(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]"
    r"(?:\.[0-9]+)?(?:Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])",
    re.IGNORECASE | re.ASCII,
)
# jsonschema's URI and date-time checkers depend on optional packages. Use
# local checkers so the checks run with a bare jsonschema install as well.
URI_CHAR = r"(?:[A-Za-z0-9._~!$&'()*+,;=-]|%[0-9A-Fa-f]{2})"
AUTHORITY = re.compile(
    rf"(?:(?:{URI_CHAR}|:)*@)?"
    rf"(?:{URI_CHAR}*|\[(?:[0-9A-Fa-f:.]+|[vV][0-9A-Fa-f]+\.[A-Za-z0-9._~!$&'()*+,;=:-]+)\])"
    r"(?::[0-9]*)?"
)
URI_PATH = re.compile(rf"(?:{URI_CHAR}|[:@/])*")
URI_QUERY = re.compile(rf"(?:{URI_CHAR}|[:@/?])*")


def valid_date_time(value):
    if not isinstance(value, str):
        return True
    if not DATE_TIME.fullmatch(value):
        return False
    normalized = value.upper()
    if normalized.endswith("Z"):
        normalized = normalized[:-1] + "+00:00"
    try:
        datetime.fromisoformat(normalized)
    except ValueError:
        return False
    return True


def valid_uri(value):
    if not isinstance(value, str):
        return True
    if not re.fullmatch(r"[!-~]+", value):
        return False
    try:
        parts = urlsplit(value)
    except ValueError:
        return False
    return bool(
        parts.scheme
        and AUTHORITY.fullmatch(parts.netloc)
        and URI_PATH.fullmatch(parts.path)
        and URI_QUERY.fullmatch(parts.query)
        and URI_QUERY.fullmatch(parts.fragment)
    )


def read_json(path):
    def reject_constant(value):
        raise ValueError(f"{value} is not a JSON value")

    with path.open(encoding="utf-8") as source:
        return json.load(source, parse_constant=reject_constant)


def issue(path, message):
    pointer = "".join("/" + str(part).replace("~", "~0").replace("/", "~1") for part in path)
    return {"path": pointer, "message": message}


def schema_issue(error):
    result = issue(error.absolute_path, error.message)
    if error.context:
        result["details"] = [schema_issue(child) for child in error.context]
    return result


def review_issue(record, path):
    review = record.get("review")
    if not isinstance(review, dict):
        return
    reviewed, due = review.get("reviewedOn"), review.get("reviewDueOn")
    if not all(isinstance(value, str) and DATE.fullmatch(value) for value in (reviewed, due)):
        return
    try:
        before_review = date.fromisoformat(due) < date.fromisoformat(reviewed)
    except ValueError:
        return  # The schema reports invalid dates.
    if before_review:
        return issue((*path, "review", "reviewDueOn"), "Review due date is before the review date.")


def extra_checks(draft):
    if not isinstance(draft, dict):
        return
    if error := review_issue(draft, ()):
        yield error
    entries = draft.get("entries")
    if not isinstance(entries, list):
        return
    first_index = {}
    for index, entry in enumerate(entries):
        if not isinstance(entry, dict):
            continue
        path = ("entries", index)
        entry_id = entry.get("entryId")
        if isinstance(entry_id, str):
            first = first_index.setdefault(entry_id, index)
            if first != index:
                yield issue((*path, "entryId"), f"Entry ID is already used at /entries/{first}/entryId.")
        if error := review_issue(entry, path):
            yield error


def schema_checks(draft, report):
    try:
        from jsonschema import Draft202012Validator, FormatChecker
        from referencing import Registry
        from referencing.exceptions import Unresolvable
    except ModuleNotFoundError as error:
        if error.name != "jsonschema":
            raise
        report["note"] = "jsonschema is not installed. Only the two extra checks ran."
        return 2

    report["jsonschema"] = version("jsonschema")
    try:
        resources = {}
        for path in sorted(SCHEMAS.rglob("*.json")):
            if path.name == "sources.json":
                continue
            schema = read_json(path)
            schema_id = schema["$id"]
            resources[schema_id] = schema
            if path.parent.name == "commongrants-v0.5.0":
                resources[COMMON_GRANTS + path.stem + ".yaml"] = schema
        registry = Registry().with_contents(resources.items())

        formats = FormatChecker(formats=["date"])
        formats.checks("date-time")(valid_date_time)
        formats.checks("uri")(valid_uri)
        validator = Draft202012Validator(
            resources[report["schema"]], registry=registry, format_checker=formats
        )
        # Collect first: an unresolved reference means the schema check did not finish.
        errors = [schema_issue(error) for error in validator.iter_errors(draft)]
    except (OSError, ValueError, KeyError, Unresolvable) as error:
        report["errors"].append(issue((), f"Could not validate with the bundled schema: {error}"))
        return 1

    report["checks"].append("JSON Schema Draft 2020-12 (date, date-time, uri)")
    report["errors"].extend(errors)
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("mode", choices=MODES)
    args = parser.parse_args()
    schema = MODES[args.mode]
    report = {
        "schema": f"https://itfti.org/schema/{schema}",
        "jsonschema": None,
        "checks": [],
        "errors": [],
        "notChecked": NOT_CHECKED,
    }
    try:
        draft = read_json(args.file)
    except (OSError, ValueError) as error:
        report["errors"].append(issue((), f"Could not read the draft as JSON: {error}"))
        outcome = 1
    else:
        report["checks"] = ["Unique entry IDs", "Review due date is on or after review date"]
        report["errors"].extend(extra_checks(draft))
        outcome = schema_checks(draft, report)

    exit_code = outcome or int(bool(report["errors"]))
    report["status"] = {0: "valid", 1: "invalid", 2: "partial"}[exit_code]
    print(json.dumps(report, indent=2))
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
