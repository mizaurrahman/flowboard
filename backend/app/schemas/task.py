from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.task import Priority
from app.schemas.common import ORMModel, UserBrief
from app.schemas.project import LabelOut


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    description: str | None = None
    column_id: UUID
    priority: Priority = Priority.medium
    due_date: date | None = None
    parent_id: UUID | None = None
    assignee_ids: list[UUID] = []
    label_ids: list[UUID] = []


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = None
    priority: Priority | None = None
    due_date: date | None = None
    parent_id: UUID | None = None
    assignee_ids: list[UUID] | None = None
    label_ids: list[UUID] | None = None


class TaskMove(BaseModel):
    column_id: UUID
    position: int = Field(ge=0)


class TaskOut(ORMModel):
    id: UUID
    project_id: UUID
    board_id: UUID
    column_id: UUID
    parent_id: UUID | None
    title: str
    description: str | None
    priority: Priority
    due_date: date | None
    position: int
    number: int
    created_at: datetime | None = None
    updated_at: datetime | None = None
    assignees: list[UserBrief] = []
    labels: list[LabelOut] = []


class CommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)


class CommentOut(ORMModel):
    id: UUID
    task_id: UUID
    body: str
    created_at: datetime | None = None
    updated_at: datetime | None = None
    author: UserBrief
