
export default function createFeaturedEquipmentController({
  equipmentCollection,
}) {
  const getFeaturedEquipment = async (req, res) => {
    try {
      const equipment = await equipmentCollection
        .find({
          status: "approved",
        })
        .sort({ createdAt: -1 })
        .limit(6)
        .toArray();

      const formattedEquipment = equipment.map((item) => ({
        ...item,
        _id: item._id.toString(),
      }));

      return res.status(200).json({
        success: true,
        count: formattedEquipment.length,
        data: formattedEquipment,
      });
    } catch (error) {
      console.error("Featured equipment error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to load featured equipment.",
      });
    }
  };

  return { getFeaturedEquipment };
}
