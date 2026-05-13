from __future__ import annotations

from typing import Protocol

from ..schemas import RenderRequest, RenderResult


class Provider(Protocol):
    name: str

    async def render(self, req: RenderRequest) -> RenderResult: ...
