from __future__ import annotations

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

AccountName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]


class AccountCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: AccountName
    currency: str = Field(default="CNY", pattern=r"^[A-Z]{3}$")


class DepositCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    account_id: int = Field(gt=0, strict=True)
    amount_cents: int = Field(gt=0, strict=True)
    description: Description = ""


class TransferCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    from_account_id: int = Field(gt=0, strict=True)
    to_account_id: int = Field(gt=0, strict=True)
    amount_cents: int = Field(gt=0, strict=True)
    description: Description = ""
