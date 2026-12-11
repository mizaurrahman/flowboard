from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import UserBrief


class RegisterIn(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserBrief


class MeOut(UserBrief):
    id: UUID
