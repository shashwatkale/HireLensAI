import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database.connection import get_db
from app.database.models import HrUser

bearer_scheme = HTTPBearer(auto_error=False)

ALLOWED_ROLES = {"hr_admin", "hr_reviewer", "recruiter"}


class AuthenticatedUser(BaseModel):
    id: str
    email: str
    full_name: str
    role: str


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        120_000,
    ).hex()
    return f"pbkdf2_sha256${salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algorithm, salt, expected = stored_hash.split("$", 2)
    except ValueError:
        return False
    if algorithm != "pbkdf2_sha256":
        return False
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        120_000,
    ).hex()
    return hmac.compare_digest(digest, expected)


def create_access_token(user: AuthenticatedUser) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "iat": int(now.timestamp()),
        "exp": int(
            (
                now + timedelta(minutes=settings.auth_token_expire_minutes)
            ).timestamp()
        ),
    }
    return jwt.encode(payload, settings.auth_secret_key, algorithm="HS256")


def decode_access_token(token: str) -> AuthenticatedUser:
    try:
        payload = jwt.decode(
            token,
            settings.auth_secret_key,
            algorithms=["HS256"],
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    role = payload.get("role", "")
    if role not in ALLOWED_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient HR permissions.",
        )

    return AuthenticatedUser(
        id=str(payload["sub"]),
        email=str(payload["email"]),
        full_name=str(payload.get("full_name", "HR User")),
        role=str(role),
    )


def seed_default_hr_user(db: Session) -> HrUser:
    existing = db.scalars(
        select(HrUser).where(HrUser.email == settings.default_hr_email)
    ).first()
    if existing:
        return existing

    user = HrUser(
        email=settings.default_hr_email,
        full_name=settings.default_hr_name,
        role=settings.default_hr_role,
        password_hash=hash_password(settings.default_hr_password),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def get_current_hr_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
    db: Annotated[Session, Depends(get_db)],
) -> AuthenticatedUser:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Sign in via POST /api/v1/auth/login.",
        )

    auth_user = decode_access_token(credentials.credentials)
    db_user = db.get(HrUser, auth_user.id)
    if db_user is not None and not db_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="HR account is disabled.",
        )
    return auth_user


def require_hr_roles(*roles: str):
    allowed = set(roles) if roles else ALLOWED_ROLES

    def _dependency(
        user: Annotated[AuthenticatedUser, Depends(get_current_hr_user)],
    ) -> AuthenticatedUser:
        if user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return user

    return _dependency
