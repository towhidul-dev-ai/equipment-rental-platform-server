
// import express from "express";
// import createEquipmentController from "../controllers/equipmentController.js";

// export default function createEquipmentRoutes({
//   equipmentCollection,
// }) {
//   const router = express.Router();

//   const controller = createEquipmentController({
//     equipmentCollection,
//   });

//   router.get("/", controller.getAllEquipment);

//   return router;
// }



import express from "express";
import createEquipmentController from "../controllers/equipmentController.js";

export default function createEquipmentRoutes({
  equipmentCollection,
}) {
  const router = express.Router();

  const controller = createEquipmentController({
    equipmentCollection,
  });

  // GET ALL APPROVED EQUIPMENT
  router.get("/", controller.getAllEquipment);

  // GET SINGLE APPROVED EQUIPMENT
  router.get("/:id", controller.getEquipmentById);

  return router;
}
