import { Router } from 'express';
import * as memberController from '../controllers/memberController.js';
import * as transactionController from '../controllers/transactionController.js';

const router = Router();

// Member CRUD
router.route('/')
  .get(memberController.listMembers)
  .post(memberController.createMember);

router.route('/:id')
  .get(memberController.getMember)
  .patch(memberController.updateMember);

router.route('/:id/status')
  .patch(memberController.updateStatus);

// Points Operations on Member (Strictly Append-Only)
router.route('/:id/transactions')
  .get(transactionController.listTransactions)
  .post(transactionController.createTransaction)
  .put(transactionController.methodNotAllowed)
  .delete(transactionController.methodNotAllowed)
  .patch(transactionController.methodNotAllowed);

export default router;
