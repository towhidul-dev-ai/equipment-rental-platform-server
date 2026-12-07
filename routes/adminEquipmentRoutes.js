
// import express from "express";
// import { createAdminEquipmentController } from "../controllers/adminEquipmentController.js";

// export function createAdminEquipmentRoutes(equipmentCollection) {
//   const router = express.Router();

//   const controller = createAdminEquipmentController(equipmentCollection);

//   router.get("/", controller.getAllEquipment);
//   router.get("/:id", controller.getEquipmentById);

//   router.patch("/:id/status", controller.updateEquipmentStatus);
//   router.put("/:id", controller.updateEquipment);
//   router.delete("/:id", controller.deleteEquipment);

//   return router;
// }



import express from "express";

import {
  checkAuthenticateUser,
  verifyRole,
} from "../middlewares/authMiddleware.js";

import {
  createAdminEquipmentController,
} from "../controllers/adminEquipmentController.js";

export function createAdminEquipmentRoutes(equipmentCollection) {
  const router = express.Router();

  const controller =
    createAdminEquipmentController(equipmentCollection);

  // Protect all admin equipment routes
  router.use(
    checkAuthenticateUser,
    verifyRole(["admin"])
  );

  // GET all equipment
  router.get("/", controller.getAllEquipment);

  // GET equipment by ID
  router.get("/:id", controller.getEquipmentById);

  // UPDATE equipment status
  router.patch(
    "/:id/status",
    controller.updateEquipmentStatus
  );

  // UPDATE equipment
  router.put("/:id", controller.updateEquipment);

  // DELETE equipment
  router.delete("/:id", controller.deleteEquipment);

  return router;
}

