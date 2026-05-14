"""Storage helpers: upload local files to S3/MinIO and return a public URL."""
from __future__ import annotations

import asyncio
import logging
import mimetypes
import os
from pathlib import Path

log = logging.getLogger(__name__)


async def upload_to_storage(local_path: Path, object_key: str) -> str:
    endpoint = os.getenv("S3_ENDPOINT")
    bucket = os.getenv("S3_BUCKET", "ai-office")
    public_base = os.getenv("S3_PUBLIC_URL")
    if not endpoint or not public_base:
        # No object storage configured — return a placeholder so the pipeline still works in dev.
        log.warning("S3_ENDPOINT/S3_PUBLIC_URL not set; returning local path as URL")
        return f"file://{local_path}"

    access_key = os.getenv("S3_ACCESS_KEY", "minioadmin")
    secret_key = os.getenv("S3_SECRET_KEY", "minioadmin")

    def _put() -> None:
        try:
            import boto3  # imported lazily to keep base deps lean
        except ImportError as exc:
            raise RuntimeError("boto3 required for object storage uploads") from exc
        s3 = boto3.client(
            "s3",
            endpoint_url=endpoint,
            aws_access_key_id=access_key,
            aws_secret_access_key=secret_key,
            region_name=os.getenv("S3_REGION", "us-east-1"),
        )
        content_type = mimetypes.guess_type(str(local_path))[0] or "application/octet-stream"
        s3.upload_file(
            str(local_path), bucket, object_key, ExtraArgs={"ContentType": content_type}
        )

    await asyncio.to_thread(_put)
    return f"{public_base.rstrip('/')}/{object_key}"
