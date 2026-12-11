from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserBrief(ORMModel):
    id: UUID
    email: EmailStr
    name: str


class MessageOut(BaseModel):
    message: str


class Timestamped(ORMModel):
    created_at: datetime | None = None
    updated_at: datetime | None = None
