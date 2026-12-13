import { Router } from "express";
import { requireAdmin } from "../../middleware/auth.js";
import { appointmentsRouter } from "./appointments.js";
import { catalogRouter } from "./catalog.js";
import { contentRouter } from "./content.js";
import { customersRouter } from "./customers.js";
import { dashboardRouter } from "./dashboard.js";
import { settingsRouter } from "./settings.js";

export const adminRouter = Router();
adminRouter.use(requireAdmin);
adminRouter.use("/dashboard", dashboardRouter);
adminRouter.use("/appointments", appointmentsRouter);
adminRouter.use("/customers", customersRouter);
adminRouter.use("/settings", settingsRouter);
adminRouter.use("/", catalogRouter);
adminRouter.use("/", contentRouter);
