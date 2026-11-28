
import express from "express";
import { createAdminEquipmentController } from "../controllers/adminEquipmentController.js";

export function createAdminEquipmentRoutes(equipmentCollection) {
  const router = express.Router();

  const controller = createAdminEquipmentController(equipmentCollection);

  router.get("/", controller.getAllEquipment);
  router.get("/:id", controller.getEquipmentById);

  router.patch("/:id/status", controller.updateEquipmentStatus);
  router.put("/:id", controller.updateEquipment);
  router.delete("/:id", controller.deleteEquipment);

  return router;
}
