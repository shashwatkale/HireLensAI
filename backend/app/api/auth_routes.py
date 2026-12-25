from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.security import (
    AuthenticatedUser,
    create_access_token,
    get_current_hr_user,
    seed_default_hr_user,
    verify_password,
)
from app.database.connection import get_db
from app.database.models import HrUser

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=255)


@router.post("/login")
def login(
    request: LoginRequest,
    db: Annotated[Session, Depends(get_db)],
):
    seed_default_hr_user(db)

    user = db.scalars(
        select(HrUser).where(HrUser.email == request.email.strip().lower())
    ).first()
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="HR account is disabled.",
        )

    auth_user = AuthenticatedUser(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
    )
    token = create_access_token(auth_user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": auth_user.model_dump(),
    }


@router.get("/me")
def get_me(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_hr_user)],
):
    return current_user.model_dump()
