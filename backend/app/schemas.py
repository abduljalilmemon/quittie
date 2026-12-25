"""Response shapes used by several endpoints (docs/api.md, "Conventions")."""

import uuid
from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, model_serializer

UtcDatetime = Annotated[datetime, AfterValidator(lambda value: value.astimezone(UTC))]


class Person(BaseModel):
    """{"id", "name"}; a deleted user is {"id", "name": "Deleted user", "deleted": true}."""

    id: uuid.UUID
    name: str
    deleted: bool = False

    @model_serializer(mode="wrap")
    def _deleted_only_when_true(self, handler):
        data = handler(self)
        if not self.deleted:
            data.pop("deleted", None)
        return data


class GroupRef(BaseModel):
    id: uuid.UUID
    name: str
