from __future__ import annotations

from redis.asyncio import Redis

from app.config import Settings

_redis: Redis | None = None


def init_redis(settings: Settings) -> Redis:
    global _redis
    _redis = Redis.from_url(settings.redis_url, decode_responses=True)
    return _redis


async def close_redis() -> None:
    global _redis
    if _redis is not None:
        await _redis.aclose()
    _redis = None


def get_redis() -> Redis:
    if _redis is None:
        raise RuntimeError("Redis client is not initialized")
    return _redis


async def check_redis() -> bool:
    client = get_redis()
    pong = await client.ping()
    return bool(pong)
