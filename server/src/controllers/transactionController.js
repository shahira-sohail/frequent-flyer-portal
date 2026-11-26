import * as pointsService from '../services/pointsService.js';

export async function createTransaction(req, res, next) {
  try {
    const result = await pointsService.createPointsTransaction(req.params.id, req.body);
    const status = result.isReplay ? 200 : 201;
    res.status(status).json({
      success: true,
      data: result.transaction,
      message: result.isReplay ? 'Transaction already processed (idempotent replay)' : 'Points transaction completed successfully'
    });
  } catch (error) {
    next(error);
  }
}

export async function listTransactions(req, res, next) {
  try {
    const result = await pointsService.getTransactionsByMember(req.params.id, req.query);
    res.status(200).json({
      success: true,
      data: result.transactions,
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
}

export function methodNotAllowed(req, res) {
  res.status(405).json({
    success: false,
    error: {
      code: 'METHOD_NOT_ALLOWED',
      message: 'Transaction ledger records are strictly append-only. Modification or deletion is not allowed.'
    }
  });
}
