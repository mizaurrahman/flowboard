import re
import uuid

from sqlalchemy.orm import Session

from app.models.workspace import Workspace


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "workspace"


def unique_workspace_slug(db: Session, name: str) -> str:
    base = slugify(name)[:100]
    candidate = base
    while db.query(Workspace).filter(Workspace.slug == candidate).first():
        candidate = f"{base}-{uuid.uuid4().hex[:6]}"
    return candidate
