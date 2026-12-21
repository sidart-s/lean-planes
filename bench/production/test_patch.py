import json
import unittest
from patch import patch
from audit import preserved

class ProtectedExamples(unittest.TestCase):
    def setUp(self):
        self.source='def f(n):\n    """\n    >>> f(1)\n    2\n    """\n    return n\n'

    def test_change_implementation(self):
        fixed=patch(self.source,['f'],json.dumps([{'old':'return n','new':'return n+1'}]))
        self.assertTrue(preserved(self.source,fixed))

    def test_original_example_cannot_change(self):
        for old,new in [('    2','    1'),('>>> f(1)','>>> f(2)'),('>>> f(1)','>>> f(1) # doctest: +SKIP')]:
            with self.assertRaises(ValueError):
                patch(self.source,['f'],json.dumps([{'old':old,'new':new}]))

    def test_scope_is_limited_to_selected_definition(self):
        with self.assertRaises(ValueError):
            patch(self.source,['f'],json.dumps([{'old':'return n','new':'return n\ng = 3'}]))

if __name__=='__main__':
    unittest.main()
