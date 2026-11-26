import { Member } from '../models/Member.js';
import { Transaction } from '../models/Transaction.js';

export async function getDashboardStats() {
  const [totalMembers, activeMembers, inactiveMembers, pointsAgg, recentTransactions] = await Promise.all([
    Member.countDocuments(),
    Member.countDocuments({ status: 'ACTIVE' }),
    Member.countDocuments({ status: 'INACTIVE' }),
    Member.aggregate([
      { $group: { _id: null, totalPoints: { $sum: '$pointsBalance' } } }
    ]),
    Transaction.find().sort({ createdAt: -1 }).limit(10)
  ]);

  const totalPointsInCirculation = pointsAgg.length > 0 ? pointsAgg[0].totalPoints : 0;

  return {
    totalMembers,
    activeMembers,
    inactiveMembers,
    totalPointsInCirculation,
    recentTransactions
  };
}
