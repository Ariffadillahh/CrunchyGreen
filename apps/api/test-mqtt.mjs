import mqtt from "mqtt";

const MQTT_URL = process.env.MQTT_URL || "mqtt://localhost:1883";
const MQTT_SECRET = process.env.MQTT_SERVER_SECRET;

const BRANCH_ID = "217f3fa7-ff67-41ee-afb6-04cfc29ce428";
const TOPIC = `branches/${BRANCH_ID}/notifications`;

const client = mqtt.connect(MQTT_URL, {
  clientId: `test-trigger-${Date.now()}`,
  username: "api-server",
  password: MQTT_SECRET,
});

client.on("connect", () => {
  console.log("✅ Terhubung ke broker, mengirim notif dummy...");

  const payload = {
    event: "LOW_STOCK_ALERT",
    data: {
      id: `${BRANCH_ID}:dummy-product-123`,
      type: "LOW_STOCK",
      branchId: BRANCH_ID,
      branchName: "Cabang Margonda 12",
      productId: "dummy-product-123",
      productName: "Produk Test Realtime",
      sku: "TEST-001",
      currentStock: 3,
      threshold: 10,
      isRead: false,
      updatedAt: new Date().toISOString(),
    },
  };

  client.publish(TOPIC, JSON.stringify(payload), { qos: 1 }, (err) => {
    if (err) {
      console.error("❌ Gagal publish:", err);
    } else {
      console.log(`🚀 Berhasil publish ke ${TOPIC}`);
    }
    client.end();
  });
});

client.on("error", (err) => {
  console.error("❌ Error koneksi:", err.message);
  client.end();
});
