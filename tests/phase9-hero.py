"""Stable command entry point for the current accessible Home hero check."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name("storefront-home-redesign.py")),run_name="__main__")
