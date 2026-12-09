from typing import Literal
from pydantic import BaseModel, Field, ConfigDict, field_validator


class Input(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)


class Login(Input):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)

    @field_validator('email')
    @classmethod
    def normalize_email(cls, value):
        if value.count('@') != 1 or not all(value.split('@')) or any(c.isspace() for c in value):
            raise ValueError('Enter a valid email address')
        return value.lower()


class Register(Login):
    name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=128)
    vendor_name: str | None = Field(default=None, min_length=2, max_length=100)


class ProductInput(Input):
    name: str = Field(min_length=2, max_length=160)
    brand: str = Field(min_length=1, max_length=80)
    pack: str = Field(pattern=r'^\d+(?:\.\d+)?\s*(?:kg|g|ml|l|pc)$', max_length=40)
    category_id: int = Field(gt=0)


class ListingInput(Input):
    product_id: int = Field(gt=0)
    price: int = Field(gt=0, le=100000000)
    quantity: int = Field(ge=0, le=1000000)


class ListingEdit(Input):
    price: int = Field(gt=0, le=100000000)
    quantity: int = Field(ge=0, le=1000000)


class CartInput(Input):
    quantity: int = Field(ge=0, le=99)


class Checkout(Input):
    address: str = Field(min_length=10, max_length=500)
    request_key: str = Field(min_length=8, max_length=80, pattern=r'^[a-zA-Z0-9_-]+$')
    expected_total: int = Field(gt=0)


class CategoryInput(Input):
    name: str = Field(min_length=2, max_length=100)


class Approval(Input):
    status: Literal['approved','rejected']


class StatusInput(Input):
    status: Literal['accepted','packed','delivered']
