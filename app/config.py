import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATABASE_URL = os.getenv('DATABASE_URL', f'sqlite:///{ROOT / "quickcart.db"}')
COOKIE_SECURE = os.getenv('COOKIE_SECURE', '0') == '1'
SESSION_HOURS = 24
STALE_MINUTES = int(os.getenv('STALE_MINUTES', '30'))
DEMO_PINCODE = '134109'
SOURCE_CONFIG = os.getenv('SOURCE_CONFIG', '')
REFRESH_SECONDS = int(os.getenv('REFRESH_SECONDS', '300'))
AUTO_CREATE_SCHEMA = os.getenv('AUTO_CREATE_SCHEMA', '1') == '1'
