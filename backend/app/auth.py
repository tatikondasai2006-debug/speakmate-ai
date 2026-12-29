from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, delete
from sqlalchemy.orm import Session
from . import ratelimit
from .database import get_db
from .models import User, InterviewSession
from .security import hash_password, verify_password, make_token, current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


def _out(user: User):
    return {"token": make_token(user.id), "user": {"id": user.id, "name": user.name, "email": user.email}}


@router.post("/register", status_code=201)
def register(data: RegisterIn, request: Request, db: Session = Depends(get_db)):
    ip_key = f"reg:{request.client.host if request.client else '?'}"
    if ratelimit.blocked(ip_key, 20, 3600):
        raise HTTPException(429, "Too many new accounts from this network. Try again later.")
    ratelimit.record(ip_key, 3600)
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists. Log in instead.")
    user = User(name=data.name.strip(), email=email, password_hash=hash_password(data.password))
    db.add(user)
    db.commit()
    return _out(user)


@router.post("/login")
def login(data: LoginIn, request: Request, db: Session = Depends(get_db)):
    key = f"login:{request.client.host if request.client else '?'}:{data.email.lower()}"
    if ratelimit.blocked(key, 5, 300):
        raise HTTPException(429, "Too many failed attempts. Wait 5 minutes and try again.")
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if not user or not verify_password(data.password, user.password_hash):
        ratelimit.record(key, 300)
        raise HTTPException(401, "Email or password is incorrect.")
    ratelimit.clear(key)
    return _out(user)


@router.get("/me")
def me(user: User = Depends(current_user)):
    return {"id": user.id, "name": user.name, "email": user.email}


class ProfileIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)


class PasswordIn(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class DeleteIn(BaseModel):
    password: str = Field(max_length=128)


@router.patch("/me")
def update_profile(data: ProfileIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    user.name = data.name.strip()
    db.commit()
    return {"id": user.id, "name": user.name, "email": user.email}


@router.post("/password")
def change_password(data: PasswordIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(400, "Your current password is incorrect.")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return {"ok": True}


@router.post("/delete-account")
def delete_account(data: DeleteIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(400, "Password is incorrect.")
    db.execute(delete(InterviewSession).where(InterviewSession.user_id == user.id))
    db.delete(user); db.commit()
    return {"ok": True}
