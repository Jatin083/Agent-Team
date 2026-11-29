"""Accounts: password hashing (scrypt), JWT access tokens and a simple login rate limit."""

import base64
import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app import config, db

_bearer = HTTPBearer(auto_error=False)
_SCRYPT = {"n": 2**14, "r": 8, "p": 1, "dklen": 32}


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, **_SCRYPT)
    return "scrypt$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(digest).decode()


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt_b64, digest_b64 = stored.split("$")
        salt, expected = base64.b64decode(salt_b64), base64.b64decode(digest_b64)
    except ValueError:
        return False
    actual = hashlib.scrypt(password.encode(), salt=salt, **_SCRYPT)
    return hmac.compare_digest(actual, expected)


# Used to keep login time similar whether or not the email exists.
_DUMMY_HASH = hash_password(secrets.token_hex(8))


def create_token(user_id: int) -> str:
    now = int(time.time())
    payload = {"sub": str(user_id), "iat": now, "exp": now + config.TOKEN_HOURS * 3600}
    return jwt.encode(payload, config.JWT_SECRET, algorithm="HS256")


def current_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict:
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in", headers={"WWW-Authenticate": "Bearer"})
    if creds is None:
        raise unauthorized
    try:
        payload = jwt.decode(creds.credentials, config.JWT_SECRET, algorithms=["HS256"])
        user = db.get_user(int(payload["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        raise unauthorized
    if user is None:
        raise unauthorized
    return user


class LoginLimiter:
    """Allows a few failed logins per email in a time window, then asks the user to wait."""

    def __init__(self, attempts: int = 5, window: int = 300):
        self.attempts, self.window = attempts, window
        self.failures: dict[str, deque] = defaultdict(deque)

    def check(self, key: str) -> None:
        q = self.failures[key]
        while q and q[0] < time.time() - self.window:
            q.popleft()
        if len(q) >= self.attempts:
            wait = int(q[0] + self.window - time.time()) + 1
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, f"Too many attempts. Try again in {wait}s.")

    def fail(self, key: str) -> None:
        self.failures[key].append(time.time())

    def reset(self, key: str) -> None:
        self.failures.pop(key, None)


login_limiter = LoginLimiter()
