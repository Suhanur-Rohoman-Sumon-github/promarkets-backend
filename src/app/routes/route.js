import { Router } from "express";
import depositRoutes from "../modules/deposit/deposit.route.js";
import userRoutes from "../modules/users/user.route.js";
import tradeRoutes from "../modules/trade/trade.route.js";
import withdrawRoutes from "../modules/withedrw/withdraw.route.js";
import adminRouter from "../modules/admin/admin.route.js";
const router = Router();

const moduleRoutes = [
  {
    path: "/deposit",
    route: depositRoutes,
  },
  { path: "/users", route: userRoutes },
  { path: "/trades", route: tradeRoutes },
  { path: "/withdraw", route: withdrawRoutes },
  { path: "/admin", route: adminRouter }
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
