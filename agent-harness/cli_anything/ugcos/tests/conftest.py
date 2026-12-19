import sys
from pathlib import Path

# ensure agent-harness root is on sys.path for `python -m pytest` from anywhere
ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
