from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from app.config import DATABASE_URL, AUTO_CREATE_SCHEMA

engine = create_engine(DATABASE_URL, connect_args={'check_same_thread': False, 'timeout': 15} if DATABASE_URL.startswith('sqlite') else {}, pool_pre_ping=True)

if engine.dialect.name == 'sqlite':
    @event.listens_for(engine, 'connect')
    def sqlite_settings(connection, _):
        cursor = connection.cursor()
        cursor.execute('PRAGMA foreign_keys=ON')
        cursor.execute('PRAGMA busy_timeout=15000')
        cursor.close()

SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass


def init_db():
    from app import models
    if AUTO_CREATE_SCHEMA:
        Base.metadata.create_all(engine)


def read_db():
    with SessionLocal() as db:
        yield db


def write_db():
    with SessionLocal() as db:
        try:
            if engine.dialect.name == 'sqlite':
                db.execute(text('BEGIN IMMEDIATE'))
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
