"""Read the pinned atlas building groups without executing the scene code."""
import json
import re

_GROUP = re.compile(r'group\("[^"]+",\s*\[\s*(?=house\()')
_HOUSE = re.compile(r'house\("[^"]+",')
_DECODER = json.JSONDecoder()


def building_parts(source, cell):
    """Match assemble.js by measuring every top from its group's lowest base."""
    groups = profiles = 0
    for group in _GROUP.split(source)[1:]:
        parts = []
        for match in _HOUSE.finditer(group):
            rings, end = _DECODER.raw_decode(group, match.end())
            props, _ = _DECODER.raw_decode(group, end + 1)
            parts.append((rings, props))
        ground = min(props['base'] for _, props in parts)
        groups += 1
        profiles += len(parts)
        for rings, props in parts:
            yield rings, props['top'] - ground
    if (groups, profiles) != (cell['groups'], cell['profiles']):
        raise ValueError(f"Unexpected building counts for {cell['id']}: {groups}, {profiles}")
