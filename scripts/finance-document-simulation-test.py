import importlib.util
import unittest
from pathlib import Path
spec = importlib.util.spec_from_file_location('simulation', Path(__file__).with_name('finance-document-simulation.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class DocumentRules(unittest.TestCase):
    def test_initial_is_not_income(self):
        self.assertEqual(module.reconcile()['incoming'], 1890500)
    def test_literal_expenses(self):
        self.assertEqual(module.reconcile()['outgoing'], 652465)
    def test_unreconciled_final(self):
        self.assertEqual(module.reconcile()['final'], 3083035)
        self.assertEqual(module.reconcile()['final']-module.SUMMARY['final'], 680500)
    def test_accounts_match_declared_balance(self):
        self.assertEqual(module.reconcile()['accounts'], 2402535)
    def test_document_counts(self):
        self.assertEqual(len(module.ROWS), 20)
        self.assertEqual(len(module.PAYMENTS), 9)

if __name__ == '__main__':
    unittest.main()
