import mqtt from "mqtt";

const MQTT_URL = process.env.MQTT_URL;
const MQTT_SECRET = process.env.MQTT_SERVER_SECRET;

export const mqttClient = mqtt.connect(MQTT_URL as string, {
  clientId: `api-server-${process.pid}`,
  username: "api-server",
  password: MQTT_SECRET,
  reconnectPeriod: 3000,
});

mqttClient.on("connect", () => {
  console.log("[MQTT] API connected to broker");
});

mqttClient.on("error", (err) => {
  console.error("[MQTT] Connection error:", err.message);
});

export const publishBranchEvent = (
  branchId: string,
  subTopic: "stock" | "notifications",
  payload: Record<string, unknown>,
): void => {
  const topic = `branches/${branchId}/${subTopic}`;
  mqttClient.publish(topic, JSON.stringify(payload), { qos: 1 }, (err) => {
    if (err) {
      console.error(`[MQTT] Failed to publish to ${topic}:`, err);
    }
  });
};
