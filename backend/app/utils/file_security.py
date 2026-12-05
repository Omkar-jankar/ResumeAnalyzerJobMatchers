import io
import os
import uuid
import zipfile
from typing import Tuple

from werkzeug.datastructures import FileStorage
from werkzeug.utils import secure_filename

ALLOWED_EXTENSIONS = {"pdf", "docx"}
ALLOWED_MIME_TYPES = {
    "pdf": {"application/pdf", "application/x-pdf", "application/octet-stream", ""},
    "docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/zip",
        "application/octet-stream",
        "",
    },
}


class FileValidationError(ValueError):
    """Raised when an uploaded file fails security, type, or size validation."""


def validate_and_inspect_upload(
    file_storage: FileStorage,
    max_bytes: int,
) -> Tuple[str, str, str, bytes]:
    """
    Validate file extension, MIME type, byte size, and actual file header/structure.
    Returns (file_type, safe_display_name, stored_uuid_filename, raw_bytes).
    """
    if file_storage is None or not file_storage.filename:
        raise FileValidationError("Please choose a PDF or DOCX resume file to upload.")

    raw_name = os.path.basename(file_storage.filename.strip())
    safe_display_name = secure_filename(raw_name) or "resume"
    if "." not in raw_name:
        raise FileValidationError("Uploaded file must have a .pdf or .docx extension.")

    ext = raw_name.rsplit(".", 1)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise FileValidationError(
            "Unsupported file type. Only PDF and DOCX files are allowed."
        )

    mimetype = (file_storage.mimetype or "").strip().lower()
    if mimetype not in ALLOWED_MIME_TYPES[ext]:
        raise FileValidationError(
            f"Invalid MIME type '{mimetype}' for .{ext} upload."
        )

    raw_bytes = file_storage.read()
    file_size = len(raw_bytes)
    if file_size == 0:
        raise FileValidationError("The uploaded file is empty (0 bytes).")

    if file_size > max_bytes:
        max_mb = max(1, round(max_bytes / (1024 * 1024)))
        raise FileValidationError(
            f"File size exceeds the maximum allowed limit of {max_mb} MB."
        )

    if ext == "pdf":
        stripped = raw_bytes.lstrip(b"\xef\xbb\xbf \t\r\n")
        if not stripped.startswith(b"%PDF-"):
            raise FileValidationError(
                "File content does not match a valid PDF document."
            )
        file_type = "PDF"
    else:
        if not raw_bytes.startswith(b"PK\x03\x04"):
            raise FileValidationError(
                "File content does not match a valid DOCX archive."
            )
        try:
            with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
                names = set(zf.namelist())
                if "word/document.xml" not in names:
                    raise FileValidationError(
                        "Uploaded archive is not a valid DOCX document."
                    )
        except zipfile.BadZipFile as exc:
            raise FileValidationError(
                "Uploaded DOCX file is corrupted or invalid."
            ) from exc
        file_type = "DOCX"

    stored_uuid_filename = f"{uuid.uuid4().hex}.{ext}"
    return file_type, safe_display_name[:255], stored_uuid_filename, raw_bytes
