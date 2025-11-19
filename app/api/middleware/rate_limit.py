"""Rate limiting middleware for API endpoints."""
from __future__ import annotations

import time
from collections import defaultdict
from typing import Callable

import redis
from fastapi import Request, Response, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware

from ..settings import settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Simple token-based rate limiting middleware.

    Limits requests per token to prevent abuse. Uses Redis for distributed
    rate limiting when available, falls back to in-memory for development.

    Default limits:
    - 1000 requests per minute per token
    - 100 requests per minute for unauthenticated requests
    """

    def __init__(
        self,
        app,
        requests_per_minute: int = 1000,
        requests_per_minute_unauth: int = 100,
    ):
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        self.requests_per_minute_unauth = requests_per_minute_unauth

        # Try to connect to Redis for distributed rate limiting
        try:
            self.redis_client = redis.from_url(settings.redis_url)
            self.redis_client.ping()
            self.use_redis = True
        except Exception:
            # Fall back to in-memory for development
            self.use_redis = False
            self.request_counts: dict[str, list[float]] = defaultdict(list)

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Skip rate limiting for health check
        if request.url.path == "/api/healthz":
            return await call_next(request)

        # Get token from header
        token = request.headers.get("X-Token", "anonymous")

        # Determine rate limit based on authentication
        limit = self.requests_per_minute if token != "anonymous" else self.requests_per_minute_unauth

        # Check rate limit
        if not self._check_rate_limit(token, limit):
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "RATE_LIMITED",
                    "message": f"Rate limit exceeded. Maximum {limit} requests per minute.",
                }
            )

        # Process request
        response = await call_next(request)

        # Add rate limit headers
        remaining = self._get_remaining(token, limit)
        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(max(0, remaining))
        response.headers["X-RateLimit-Reset"] = str(int(time.time()) + 60)

        return response

    def _check_rate_limit(self, token: str, limit: int) -> bool:
        """Check if the token is within rate limit."""
        now = time.time()
        window_start = now - 60  # 1 minute window

        if self.use_redis:
            return self._check_redis(token, limit, now, window_start)
        else:
            return self._check_memory(token, limit, now, window_start)

    def _check_redis(self, token: str, limit: int, now: float, window_start: float) -> bool:
        """Redis-based rate limiting."""
        key = f"rate_limit:{token}"

        try:
            # Use Redis sorted set to track requests
            pipe = self.redis_client.pipeline()

            # Remove old requests outside the window
            pipe.zremrangebyscore(key, 0, window_start)

            # Count requests in current window
            pipe.zcard(key)

            # Add current request
            pipe.zadd(key, {str(now): now})

            # Set expiry
            pipe.expire(key, 120)  # 2 minutes to be safe

            results = pipe.execute()
            count = results[1]

            return count < limit
        except Exception:
            # On Redis error, allow the request (fail open)
            return True

    def _check_memory(self, token: str, limit: int, now: float, window_start: float) -> bool:
        """In-memory rate limiting (for development)."""
        # Clean old requests
        self.request_counts[token] = [
            ts for ts in self.request_counts[token] if ts > window_start
        ]

        # Check limit
        if len(self.request_counts[token]) >= limit:
            return False

        # Record request
        self.request_counts[token].append(now)
        return True

    def _get_remaining(self, token: str, limit: int) -> int:
        """Get remaining requests in current window."""
        now = time.time()
        window_start = now - 60

        if self.use_redis:
            try:
                key = f"rate_limit:{token}"
                count = self.redis_client.zcount(key, window_start, now)
                return limit - count
            except Exception:
                return limit
        else:
            current_requests = [
                ts for ts in self.request_counts.get(token, []) if ts > window_start
            ]
            return limit - len(current_requests)
