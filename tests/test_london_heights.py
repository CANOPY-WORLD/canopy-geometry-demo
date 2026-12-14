import unittest

from tools.london_heights import building_parts


class LondonHeights(unittest.TestCase):
    def test_group_ground_preserves_upper_parts_and_resets_between_buildings(self):
        source = '''group("tile",[
          group("a",[house("p0",[],{"base":45.32,"top":54.33}),
                     house("p1",[],{"base":50,"top":60})]),
          group("b",[house("p0",[],{"base":0,"top":31})])
        ])'''
        parts = list(building_parts(source, dict(id='tile', groups=2, profiles=3)))
        self.assertEqual([round(h,2) for _, h in parts], [9.01,14.68,31])

    def test_unrecognized_format_fails_before_publishing_partial_results(self):
        with self.assertRaises(ValueError):
            list(building_parts('group("tile",[])', dict(id='tile',groups=1,profiles=1)))
