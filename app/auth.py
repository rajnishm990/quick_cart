import hashlib
import hmac
import secrets
from datetime import timedelta
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session as DBSession
from app.config import COOKIE_SECURE, SESSION_HOURS
from app.db import read_db, write_db
from app.models import User, Session, Vendor, now
from sqlalchemy import select

COOKIE = 'quickcart_session'


def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1).hex()
    return f'{salt}:{digest}'


def verify_password(password, encoded):
    salt, _ = encoded.split(':', 1)
    return hmac.compare_digest(hash_password(password, salt), encoded)


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(db, user, response):
    token = secrets.token_urlsafe(32)
    db.add(Session(token_hash=token_hash(token), user_id=user.id, expires_at=now()+timedelta(hours=SESSION_HOURS)))
    response.set_cookie(COOKIE, token, httponly=True, secure=COOKIE_SECURE, samesite='lax', max_age=SESSION_HOURS*3600, path='/')


def identify(request, db):
    token = request.cookies.get(COOKIE)
    if token:
        session = db.get(Session, token_hash(token))
        if session and session.expires_at > now():
            return db.get(User, session.user_id)
    raise HTTPException(401, 'Sign in first')


def current_user(request: Request, db: DBSession = Depends(read_db)):
    return identify(request, db)


def write_user(request: Request, db: DBSession = Depends(write_db, scope='function')):
    user = identify(request, db)
    return db.scalar(select(User).where(User.id == user.id).with_for_update())


def require(user, role):
    if user.role != role:
        raise HTTPException(403, f'{role.title()} access required')


def vendor_for(db, user, approved=True, lock=False):
    require(user, 'vendor')
    query = select(Vendor).where(Vendor.user_id == user.id)
    vendor = db.scalar(query.with_for_update() if lock else query)
    if not vendor or (approved and vendor.status != 'approved'):
        raise HTTPException(403, 'Vendor approval required')
    return vendor


def user_data(db, user):
    vendor = db.scalar(select(Vendor).where(Vendor.user_id == user.id)) if user.role == 'vendor' else None
    return {'id':user.id, 'name':user.name, 'email':user.email, 'role':user.role, 'vendor_status':vendor.status if vendor else None, 'vendor_name':vendor.name if vendor else None}
