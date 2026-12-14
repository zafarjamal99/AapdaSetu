"""Authenticated operational information and generic image analysis."""

from fastapi import APIRouter

from . import roads, vision, weather

router = APIRouter(prefix="/api", tags=["Intelligence"])
for module in (roads, weather, vision):
    router.include_router(module.router)
