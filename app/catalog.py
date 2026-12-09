import re
from decimal import Decimal
from fastapi import HTTPException
from sqlalchemy import select, or_
from app.models import Product, Category, Listing, Inventory, Vendor


def words(value):
    return ' '.join(re.findall(r'[a-z0-9]+', value.lower()))


def pack_key(pack):
    match = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|l|pc)\s*', pack.lower())
    if not match:
        raise ValueError('Unsupported pack size')
    number, unit = match.groups()
    number = Decimal(number)
    if number <= 0:
        raise ValueError('Pack size must be positive')
    if unit in ('kg','l'):
        number *= 1000
        unit = {'kg':'g','l':'ml'}[unit]
    return f'{format(number.normalize(), "f")}{unit}'


def match_key(name, brand, pack):
    return '|'.join((words(brand), words(name), pack_key(pack)))


def product_data(product, category):
    return {'id':product.id,'name':product.name,'brand':product.brand,'pack':product.pack,'image':product.image,'category':category.name,'category_id':category.id,'active':product.active}


def product_query(q='', category_id=None, active=True):
    stmt = select(Product, Category).join(Category)
    if active:
        stmt = stmt.where(Product.active.is_(True))
    for term in words(q).split()[:8]:
        pattern = f'%{term}%'
        stmt = stmt.where(or_(Product.name.ilike(pattern), Product.brand.ilike(pattern), Product.pack.ilike(pattern)))
    if category_id:
        stmt = stmt.where(Product.category_id == category_id)
    return stmt.order_by(Product.name)


def create_product(db, data):
    if not db.get(Category, data.category_id):
        raise HTTPException(404, 'Category not found')
    try:
        key = match_key(data.name, data.brand, data.pack)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    existing = db.scalar(select(Product).where(Product.match_key == key))
    if existing:
        if not existing.active:
            raise HTTPException(409, 'Product is archived; contact admin')
        return existing
    product = Product(**data.model_dump(), match_key=key)
    db.add(product)
    db.flush()
    return product


def listing_query():
    return select(Listing, Product, Inventory, Vendor).join(Product, Listing.product_id == Product.id).join(Inventory).join(Vendor)


def listing_data(row):
    listing, product, inventory, vendor = row
    return {'id':listing.id,'product_id':product.id,'name':product.name,'brand':product.brand,'pack':product.pack,'image':product.image,'vendor':vendor.name,'vendor_id':vendor.id,'price':listing.price,'quantity':inventory.quantity,'active':listing.active and product.active and vendor.status == 'approved'}


def visible_listings(stmt):
    return stmt.where(Listing.active.is_(True), Product.active.is_(True), Vendor.status == 'approved')
