"""Product preservation: builds a single still where the product is pixel-locked
and the persona/scene is whatever the prompt asks for.

Each backend takes:
  - product_image_url: the source product photo (the one that must stay identical)
  - persona_ref_image_url: optional reference of the actor (for IP-Adapter face mode)
  - prompt: the scene description (what the actor is doing, location, mood, etc.)

and returns a local Path to the produced reference frame.
"""
from .selector import compose_reference_frame  # noqa: F401
