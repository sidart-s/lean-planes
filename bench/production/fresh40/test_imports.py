import json
import unittest
from patch import patch, migration

class ImportScope(unittest.TestCase):
    source = 'import legacy, keep\n\ndef call():\n    return legacy.make()\n'

    def apply(self, replacement, allowed=True):
        edits = [{'target':'@imports', 'old':'import legacy, keep', 'new':replacement}]
        return patch(self.source, ['call'], json.dumps(edits), allowed)

    def test_alias(self):
        new = 'import keep\nfrom types import ModuleType as make'
        self.assertTrue(self.apply(new).startswith(new))

    def test_scope(self):
        self.assertFalse(migration({'title':'fix invalid values'}))
        self.assertTrue(migration({'title':'deprecation of legacy module'}))
        with self.assertRaises(ValueError):
            self.apply('import keep', False)
        for replacement in ['import keep; call()', 'flag = True', 'pass']:
            with self.assertRaises(ValueError):
                self.apply(replacement)

if __name__ == '__main__':
    unittest.main()
