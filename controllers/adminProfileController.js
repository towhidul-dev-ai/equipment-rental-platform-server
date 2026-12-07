
// import { ObjectId } from "mongodb";

// export default function createAdminProfileController({
//   userCollection,
//   profileCollection,
// }) {
//   async function getProfile(req, res) {
//     try {
//       const { adminId } = req.params;

//       if (!ObjectId.isValid(adminId)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid admin ID.",
//         });
//       }

//       const admin = await userCollection.findOne({
//         _id: new ObjectId(adminId),
//         role: "admin",
//       });

//       if (!admin) {
//         return res.status(404).json({
//           success: false,
//           message: "Admin account not found.",
//         });
//       }

//       const profile = await profileCollection.findOne({
//         userId: admin._id.toString(),
//       });

//       return res.status(200).json({
//         success: true,
//         data: {
//           id: admin._id.toString(),
//           name: admin.name || "",
//           email: admin.email || "",
//           image: admin.image || "",
//           phone: profile?.phone || "",
//           address: profile?.address || "",
//         },
//       });
//     } catch (error) {
//       console.error("Get admin profile error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to load admin profile.",
//       });
//     }
//   }

//   async function updateProfile(req, res) {
//     try {
//       const { adminId } = req.params;

//       // Validate request body
//       if (!req.body || typeof req.body !== "object") {
//         return res.status(400).json({
//           success: false,
//           message: "Request body is missing or invalid.",
//         });
//       }

//       const { name, email, image, phone, address } = req.body;

//       if (!ObjectId.isValid(adminId)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid admin ID.",
//         });
//       }

//       const admin = await userCollection.findOne({
//         _id: new ObjectId(adminId),
//         role: "admin",
//       });

//       if (!admin) {
//         return res.status(404).json({
//           success: false,
//           message: "Admin account not found.",
//         });
//       }

//       if (
//         typeof name !== "string" ||
//         name.trim().length < 2 ||
//         typeof email !== "string" ||
//         !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Please enter a valid name and email.",
//         });
//       }

//       if (
//         typeof image !== "string" ||
//         typeof phone !== "string" ||
//         typeof address !== "string"
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid profile information.",
//         });
//       }

//       const normalizedEmail = email.trim().toLowerCase();

//       const existingEmail = await userCollection.findOne({
//         email: normalizedEmail,
//         _id: { $ne: admin._id },
//       });

//       if (existingEmail) {
//         return res.status(409).json({
//           success: false,
//           message: "This email is already in use.",
//         });
//       }

//       if (image.trim()) {
//         try {
//           const imageUrl = new URL(image.trim());

//           if (!["http:", "https:"].includes(imageUrl.protocol)) {
//             throw new Error("Invalid image URL");
//           }
//         } catch {
//           return res.status(400).json({
//             success: false,
//             message: "Please enter a valid image URL.",
//           });
//         }
//       }

//       await userCollection.updateOne(
//         { _id: admin._id },
//         {
//           $set: {
//             name: name.trim(),
//             email: normalizedEmail,
//             image: image.trim(),
//             updatedAt: new Date(),
//           },
//         }
//       );

//       await profileCollection.updateOne(
//         { userId: admin._id.toString() },
//         {
//           $set: {
//             userId: admin._id.toString(),
//             phone: phone.trim(),
//             address: address.trim(),
//             updatedAt: new Date(),
//           },
//           $setOnInsert: {
//             createdAt: new Date(),
//           },
//         },
//         { upsert: true }
//       );

//       return res.status(200).json({
//         success: true,
//         message: "Admin profile updated successfully.",
//         data: {
//           id: admin._id.toString(),
//           name: name.trim(),
//           email: normalizedEmail,
//           image: image.trim(),
//           phone: phone.trim(),
//           address: address.trim(),
//         },
//       });
//     } catch (error) {
//       console.error("Update admin profile error:", error);

//       if (error.code === 11000) {
//         return res.status(409).json({
//           success: false,
//           message: "This email is already in use.",
//         });
//       }

//       return res.status(500).json({
//         success: false,
//         message: "Failed to update admin profile.",
//       });
//     }
//   }

//   return {
//     getProfile,
//     updateProfile,
//   };
// }


import { ObjectId } from "mongodb";

export default function createAdminProfileController({
  userCollection,
  profileCollection,
}) {
  async function getProfile(req, res) {
    try {
      const adminId = req.user.id;

      if (!ObjectId.isValid(adminId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid admin ID.",
        });
      }

      const admin = await userCollection.findOne({
        _id: new ObjectId(adminId),
        role: "admin",
      });

      if (!admin) {
        return res.status(404).json({
          success: false,
          message: "Admin account not found.",
        });
      }

      const profile = await profileCollection.findOne({
        userId: admin._id.toString(),
      });

      return res.status(200).json({
        success: true,
        data: {
          id: admin._id.toString(),
          name: admin.name || "",
          email: admin.email || "",
          image: admin.image || "",
          phone: profile?.phone || "",
          address: profile?.address || "",
        },
      });
    } catch (error) {
      console.error("Get admin profile error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to load admin profile.",
      });
    }
  }

  async function updateProfile(req, res) {
    try {
      const adminId = req.user.id;

      if (!ObjectId.isValid(adminId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid admin ID.",
        });
      }

      if (!req.body || typeof req.body !== "object") {
        return res.status(400).json({
          success: false,
          message: "Request body is missing or invalid.",
        });
      }

      const { name, email, image, phone, address } = req.body;

      const admin = await userCollection.findOne({
        _id: new ObjectId(adminId),
        role: "admin",
      });

      if (!admin) {
        return res.status(404).json({
          success: false,
          message: "Admin account not found.",
        });
      }

      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid name and email.",
        });
      }

      if (
        typeof image !== "string" ||
        typeof phone !== "string" ||
        typeof address !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid profile information.",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();

      const existingEmail = await userCollection.findOne({
        email: normalizedEmail,
        _id: { $ne: admin._id },
      });

      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: "This email is already in use.",
        });
      }

      if (image.trim()) {
        try {
          const imageUrl = new URL(image.trim());

          if (!["http:", "https:"].includes(imageUrl.protocol)) {
            throw new Error("Invalid image URL");
          }
        } catch {
          return res.status(400).json({
            success: false,
            message: "Please enter a valid image URL.",
          });
        }
      }

      await userCollection.updateOne(
        { _id: admin._id },
        {
          $set: {
            name: name.trim(),
            email: normalizedEmail,
            image: image.trim(),
            updatedAt: new Date(),
          },
        }
      );

      await profileCollection.updateOne(
        { userId: admin._id.toString() },
        {
          $set: {
            userId: admin._id.toString(),
            phone: phone.trim(),
            address: address.trim(),
            updatedAt: new Date(),
          },
          $setOnInsert: {
            createdAt: new Date(),
          },
        },
        { upsert: true }
      );

      return res.status(200).json({
        success: true,
        message: "Admin profile updated successfully.",
        data: {
          id: admin._id.toString(),
          name: name.trim(),
          email: normalizedEmail,
          image: image.trim(),
          phone: phone.trim(),
          address: address.trim(),
        },
      });
    } catch (error) {
      console.error("Update admin profile error:", error);

      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "This email is already in use.",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Failed to update admin profile.",
      });
    }
  }

  return {
    getProfile,
    updateProfile,
  };
}
