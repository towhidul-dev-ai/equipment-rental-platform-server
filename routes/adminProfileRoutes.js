
// import express from "express";
// import createAdminProfileController from "../controllers/adminProfileController.js";

// export default function createAdminProfileRoutes({
//   userCollection,
//   profileCollection,
// }) {
//   const router = express.Router();

//   const controller = createAdminProfileController({
//     userCollection,
//     profileCollection,
//   });

//   router.get("/:adminId", controller.getProfile);
//   router.patch("/:adminId", controller.updateProfile);

//   return router;
// }



import express from "express";

import createAdminProfileController from "../controllers/adminProfileController.js";

import {
  checkAuthenticateUser,
  verifyRole,
} from "../middlewares/authMiddleware.js";

export default function createAdminProfileRoutes({
  userCollection,
  profileCollection,
}) {
  const router = express.Router();

  const controller = createAdminProfileController({
    userCollection,
    profileCollection,
  });

  // Protect all admin profile routes
  router.use(
    checkAuthenticateUser,
    verifyRole(["admin"])
  );

  // GET admin profile
  router.get("/", controller.getProfile);

  // UPDATE admin profile
  router.patch("/", controller.updateProfile);

  return router;
}
