
import express from "express";
import createFeaturedEquipmentController from "../controllers/featuredEquipmentController.js";

export default function createFeaturedEquipmentRoutes({
  equipmentCollection,
}) {
  const router = express.Router();

  const controller = createFeaturedEquipmentController({
    equipmentCollection,
  });

  router.get("/", controller.getFeaturedEquipment);

  return router;
}
