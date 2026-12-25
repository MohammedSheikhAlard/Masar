import actions from "./actions";
import { Router, type IRouter } from "express";
import authRouter from "./auth";
import driverRouter from "./driver";
import healthRouter from "./health";
import liveRouter from "./live";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(driverRouter);
router.use(liveRouter);
router.use(actions);

export default router;
