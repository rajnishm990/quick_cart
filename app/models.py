from datetime import datetime, timezone
from sqlalchemy import String, Integer, Boolean, DateTime, ForeignKey, UniqueConstraint, CheckConstraint, Index, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db import Base


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = 'users'
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(256))
    name: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(16), default='customer')
    __table_args__ = (CheckConstraint("role in ('customer','vendor','admin')"),)


class Session(Base):
    __tablename__ = 'sessions'
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True)


class Vendor(Base):
    __tablename__ = 'vendors'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(16), default='pending')
    commission_bps: Mapped[int] = mapped_column(Integer, default=1000)
    __table_args__ = (CheckConstraint("status in ('pending','approved','rejected')"), CheckConstraint('commission_bps between 0 and 10000'))


class Category(Base):
    __tablename__ = 'categories'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)


class Product(Base):
    __tablename__ = 'products'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    brand: Mapped[str] = mapped_column(String(80))
    pack: Mapped[str] = mapped_column(String(40))
    category_id: Mapped[int] = mapped_column(ForeignKey('categories.id'), index=True)
    image: Mapped[str] = mapped_column(String(500), default='/static/generic.svg')
    match_key: Mapped[str] = mapped_column(String(240), unique=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Listing(Base):
    __tablename__ = 'listings'
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey('products.id'), index=True)
    vendor_id: Mapped[int] = mapped_column(ForeignKey('vendors.id'), index=True)
    price: Mapped[int] = mapped_column(Integer)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    __table_args__ = (UniqueConstraint('vendor_id','product_id'), CheckConstraint('price > 0'))


class Inventory(Base):
    __tablename__ = 'inventory'
    listing_id: Mapped[int] = mapped_column(ForeignKey('listings.id'), primary_key=True)
    quantity: Mapped[int] = mapped_column(Integer)
    __table_args__ = (CheckConstraint('quantity >= 0'),)


class CartItem(Base):
    __tablename__ = 'cart_items'
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), primary_key=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey('listings.id'), primary_key=True)
    quantity: Mapped[int] = mapped_column(Integer)
    __table_args__ = (CheckConstraint('quantity between 1 and 99'),)


class Order(Base):
    __tablename__ = 'orders'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True)
    request_key: Mapped[str] = mapped_column(String(80))
    address: Mapped[str] = mapped_column(String(500))
    total: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    __table_args__ = (UniqueConstraint('user_id','request_key'), CheckConstraint('total >= 0'))


class VendorOrder(Base):
    __tablename__ = 'vendor_orders'
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey('orders.id'), index=True)
    vendor_id: Mapped[int] = mapped_column(ForeignKey('vendors.id'), index=True)
    total: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default='placed')
    __table_args__ = (UniqueConstraint('order_id','vendor_id'), CheckConstraint('total >= 0'), CheckConstraint("status in ('placed','accepted','packed','delivered')"))


class OrderItem(Base):
    __tablename__ = 'order_items'
    id: Mapped[int] = mapped_column(primary_key=True)
    vendor_order_id: Mapped[int] = mapped_column(ForeignKey('vendor_orders.id'), index=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey('listings.id'))
    product_name: Mapped[str] = mapped_column(String(240))
    unit_price: Mapped[int] = mapped_column(Integer)
    quantity: Mapped[int] = mapped_column(Integer)
    __table_args__ = (CheckConstraint('unit_price > 0'), CheckConstraint('quantity > 0'))


class Payment(Base):
    __tablename__ = 'payments'
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey('orders.id'), unique=True)
    amount: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(30), default='demo_paid')
    method: Mapped[str] = mapped_column(String(30), default='simulated')


class Commission(Base):
    __tablename__ = 'commissions'
    id: Mapped[int] = mapped_column(primary_key=True)
    vendor_order_id: Mapped[int] = mapped_column(ForeignKey('vendor_orders.id'), unique=True)
    rate_bps: Mapped[int] = mapped_column(Integer)
    amount: Mapped[int] = mapped_column(Integer)
    vendor_net: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default='pending')
    settled_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (CheckConstraint('amount >= 0 and vendor_net >= 0'), CheckConstraint("status in ('pending','payable','demo_settled')"))


class Platform(Base):
    __tablename__ = 'platforms'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)
    slug: Mapped[str] = mapped_column(String(40), unique=True)


class ProductPrice(Base):
    __tablename__ = 'product_prices'
    id: Mapped[int] = mapped_column(primary_key=True)
    platform_id: Mapped[int] = mapped_column(ForeignKey('platforms.id'), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey('products.id'), index=True)
    pincode: Mapped[str] = mapped_column(String(6))
    external_id: Mapped[str] = mapped_column(String(120))
    price: Mapped[int] = mapped_column(Integer)
    mrp: Mapped[int | None] = mapped_column(Integer, nullable=True)
    available: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    eta_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    source: Mapped[str] = mapped_column(String(20))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    __table_args__ = (UniqueConstraint('platform_id','product_id','pincode'), UniqueConstraint('platform_id','external_id','pincode'), CheckConstraint('price > 0'), CheckConstraint('mrp is null or mrp >= price'), CheckConstraint('eta_minutes is null or eta_minutes >= 0'), Index('ix_prices_location_product','pincode','product_id'))


class IngestionRun(Base):
    __tablename__ = 'ingestion_runs'
    id: Mapped[int] = mapped_column(primary_key=True)
    platform: Mapped[str] = mapped_column(String(40))
    pincode: Mapped[str] = mapped_column(String(6))
    source: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20))
    matched: Mapped[int] = mapped_column(Integer, default=0)
    skipped: Mapped[int] = mapped_column(Integer, default=0)
    detail: Mapped[str] = mapped_column(Text, default='')
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
