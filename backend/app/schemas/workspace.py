from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from app.models.workspace import WorkspaceRole
from app.schemas.common import ORMModel, Timestamped, UserBrief


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class WorkspaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)


class WorkspaceOut(Timestamped):
    id: UUID
    name: str
    slug: str
    role: WorkspaceRole | None = None


class MemberOut(ORMModel):
    id: UUID
    role: WorkspaceRole
    user: UserBrief


class MemberInvite(BaseModel):
    email: EmailStr
    role: WorkspaceRole = WorkspaceRole.member


class MemberRoleUpdate(BaseModel):
    role: WorkspaceRole
