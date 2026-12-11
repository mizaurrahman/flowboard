from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel, Timestamped


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    key: str = Field(min_length=2, max_length=12, pattern=r"^[A-Z][A-Z0-9]*$")
    description: str | None = None


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = None


class ProjectOut(Timestamped):
    id: UUID
    workspace_id: UUID
    name: str
    key: str
    description: str | None


class BoardColumnOut(ORMModel):
    id: UUID
    name: str
    position: int
    is_done: bool


class BoardOut(ORMModel):
    id: UUID
    project_id: UUID
    name: str
    columns: list[BoardColumnOut] = []


class ColumnUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    position: int | None = None


class ColumnsReorder(BaseModel):
    column_ids: list[UUID]


class LabelCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    color: str = Field(default="#0F766E", pattern=r"^#[0-9A-Fa-f]{6}$")


class LabelUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")


class LabelOut(ORMModel):
    id: UUID
    project_id: UUID
    name: str
    color: str
