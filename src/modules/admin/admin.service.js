const Order = require('../orders/orders.model');
const Customer = require('../customers/customers.model');
const Product = require('../products/products.model');

let cachedOverview = null;
let cachedOverviewTimestamp = 0;
const DASHBOARD_CACHE_TTL_MS = 30 * 1000; // 30 seconds cache for instant response

/**
 * Admin Service Architecture
 */
class AdminService {
  async getDashboardOverview() {
    if (cachedOverview && Date.now() - cachedOverviewTimestamp < DASHBOARD_CACHE_TTL_MS) {
      return cachedOverview;
    }

    const [salesResult, totalOrders, totalCustomers, totalProducts] = await Promise.all([
      Order.aggregate([
        {
          $match: {
            paymentStatus: 'paid',
            orderStatus: { $nin: ['cancelled', 'payment_rejected', 'refunded', 'returned'] },
          },
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: {
                $ifNull: ['$total', { $ifNull: ['$totalAmount', 0] }],
              },
            },
          },
        },
      ]),
      Order.countDocuments({ orderStatus: { $nin: ['cancelled', 'payment_rejected', 'returned'] } }),
      Customer.countDocuments(),
      Product.countDocuments({ status: { $ne: 'archived' } }),
    ]);

    const totalSales = Number(salesResult[0]?.total) || 0;

    cachedOverview = {
      totalSales,
      totalOrders,
      totalCustomers,
      totalProducts,
    };
    cachedOverviewTimestamp = Date.now();

    return cachedOverview;
  }
}

module.exports = new AdminService();
