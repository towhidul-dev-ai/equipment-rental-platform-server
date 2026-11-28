
import { ObjectId } from "mongodb";

const ALLOWED_STATUSES = ["pending", "approved", "rejected"];

const EDITABLE_FIELDS = [
  "name",
  "description",
  "category",
  "location",
  "rentalPrice",
  "rentalType",
  "availableQuantity",
  "condition",
  "brand",
  "model",
  "image",
  "rentalTerms",
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validateEquipmentId(id) {
  return typeof id === "string" && ObjectId.isValid(id);
}

function cleanText(value, maxLength = 1000) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

export function createAdminEquipmentController(equipmentCollection) {
  // GET ALL EQUIPMENT
  async function getAllEquipment(req, res) {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(
        50,
        Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
      );

      const search = cleanText(req.query.search, 100);
      const status = cleanText(req.query.status, 20).toLowerCase();
      const category = cleanText(req.query.category, 100);

      const filter = {};

      if (status && status !== "all") {
        if (!ALLOWED_STATUSES.includes(status)) {
          return res.status(400).json({
            success: false,
            message: "Invalid equipment status.",
          });
        }

        filter.status = status;
      }

      if (category && category !== "all") {
        filter.category = category;
      }

      if (search) {
        const regex = new RegExp(escapeRegex(search), "i");

        filter.$or = [
          { name: regex },
          { category: regex },
          { ownerName: regex },
          { ownerEmail: regex },
          { brand: regex },
          { model: regex },
        ];
      }

      const skip = (page - 1) * limit;

      const [equipment, total, pending, approved, rejected] =
        await Promise.all([
          equipmentCollection
            .find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .toArray(),

          equipmentCollection.countDocuments(filter),

          equipmentCollection.countDocuments({ status: "pending" }),
          equipmentCollection.countDocuments({ status: "approved" }),
          equipmentCollection.countDocuments({ status: "rejected" }),
        ]);

      return res.status(200).json({
        success: true,
        data: equipment,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
        stats: {
          total: await equipmentCollection.countDocuments({}),
          pending,
          approved,
          rejected,
        },
      });
    } catch (error) {
      console.error("ADMIN GET EQUIPMENT ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve equipment.",
      });
    }
  }

  // GET SINGLE EQUIPMENT
  async function getEquipmentById(req, res) {
    try {
      const { id } = req.params;

      if (!validateEquipmentId(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid equipment ID.",
        });
      }

      const equipment = await equipmentCollection.findOne({
        _id: new ObjectId(id),
      });

      if (!equipment) {
        return res.status(404).json({
          success: false,
          message: "Equipment not found.",
        });
      }

      return res.status(200).json({
        success: true,
        data: equipment,
      });
    } catch (error) {
      console.error("ADMIN GET EQUIPMENT DETAILS ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to retrieve equipment details.",
      });
    }
  }

  // APPROVE OR REJECT EQUIPMENT
  async function updateEquipmentStatus(req, res) {
    try {
      const { id } = req.params;
      const status = cleanText(req.body?.status, 20).toLowerCase();

      if (!validateEquipmentId(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid equipment ID.",
        });
      }

      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be pending, approved, or rejected.",
        });
      }

      const result = await equipmentCollection.updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            status,
            updatedAt: new Date(),
          },
        }
      );

      if (!result.matchedCount) {
        return res.status(404).json({
          success: false,
          message: "Equipment not found.",
        });
      }

      const updatedEquipment = await equipmentCollection.findOne({
        _id: new ObjectId(id),
      });

      return res.status(200).json({
        success: true,
        message: `Equipment ${status} successfully.`,
        data: updatedEquipment,
      });
    } catch (error) {
      console.error("ADMIN UPDATE EQUIPMENT STATUS ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update equipment status.",
      });
    }
  }

  // UPDATE EQUIPMENT DETAILS
  async function updateEquipment(req, res) {
    try {
      const { id } = req.params;

      if (!validateEquipmentId(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid equipment ID.",
        });
      }

      const updates = {};
      const body = req.body || {};

      for (const field of EDITABLE_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(body, field)) {
          updates[field] = body[field];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          success: false,
          message: "No editable fields were provided.",
        });
      }

      // Validate and normalize text fields.
      const textLimits = {
        name: 150,
        description: 3000,
        category: 100,
        location: 250,
        rentalType: 50,
        condition: 50,
        brand: 100,
        model: 100,
        image: 1000,
        rentalTerms: 2000,
      };

      for (const [field, maxLength] of Object.entries(textLimits)) {
        if (field in updates) {
          if (typeof updates[field] !== "string") {
            return res.status(400).json({
              success: false,
              message: `${field} must be text.`,
            });
          }

          updates[field] = cleanText(updates[field], maxLength);
        }
      }

      if ("name" in updates && updates.name.length < 2) {
        return res.status(400).json({
          success: false,
          message: "Equipment name must contain at least 2 characters.",
        });
      }

      if ("rentalPrice" in updates) {
        const price = Number(updates.rentalPrice);

        if (!Number.isFinite(price) || price <= 0) {
          return res.status(400).json({
            success: false,
            message: "Rental price must be greater than zero.",
          });
        }

        updates.rentalPrice = price;
      }

      if ("availableQuantity" in updates) {
        const quantity = Number(updates.availableQuantity);

        if (!Number.isInteger(quantity) || quantity < 0) {
          return res.status(400).json({
            success: false,
            message: "Available quantity must be a non-negative integer.",
          });
        }

        updates.availableQuantity = quantity;
      }

      if ("image" in updates && updates.image) {
        try {
          const imageUrl = new URL(updates.image);

          if (!["http:", "https:"].includes(imageUrl.protocol)) {
            throw new Error("Invalid protocol");
          }
        } catch {
          return res.status(400).json({
            success: false,
            message: "Image must be a valid HTTP or HTTPS URL.",
          });
        }
      }

      updates.updatedAt = new Date();

      const result = await equipmentCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updates }
      );

      if (!result.matchedCount) {
        return res.status(404).json({
          success: false,
          message: "Equipment not found.",
        });
      }

      const updatedEquipment = await equipmentCollection.findOne({
        _id: new ObjectId(id),
      });

      return res.status(200).json({
        success: true,
        message: "Equipment updated successfully.",
        data: updatedEquipment,
      });
    } catch (error) {
      console.error("ADMIN UPDATE EQUIPMENT ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update equipment.",
      });
    }
  }

  // DELETE EQUIPMENT
  async function deleteEquipment(req, res) {
    try {
      const { id } = req.params;

      if (!validateEquipmentId(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid equipment ID.",
        });
      }

      const result = await equipmentCollection.deleteOne({
        _id: new ObjectId(id),
      });

      if (!result.deletedCount) {
        return res.status(404).json({
          success: false,
          message: "Equipment not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Equipment deleted successfully.",
      });
    } catch (error) {
      console.error("ADMIN DELETE EQUIPMENT ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to delete equipment.",
      });
    }
  }

  return {
    getAllEquipment,
    getEquipmentById,
    updateEquipmentStatus,
    updateEquipment,
    deleteEquipment,
  };
}
