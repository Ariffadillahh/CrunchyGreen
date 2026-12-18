import { Aedes } from "aedes";
import { createServer } from "aedes-server-factory";
import dotenv from "dotenv";

dotenv.config();

const TCP_PORT = Number(process.env.MQTT_TCP_PORT || 1883);
const WS_PORT = Number(process.env.MQTT_WS_PORT || 8888);

const aedes = await Aedes.createBroker();

aedes.authenticate = (client, username, password, callback) => {
  const secret = process.env.MQTT_SERVER_SECRET;
  const pass = password?.toString();

  if (username === "api-server" && pass === secret) {
    return callback(null, true);
  }

  if (username === "pos-client" && pass) {
    return callback(null, true);
  }

  console.warn(
    `[MQTT] Auth FAILED for client: ${client.id} (user: ${username})`,
  );
  const error = new Error("Auth error") as Error & { returnCode: number };
  error.returnCode = 4;
  return callback(error, false);
};

const tcpServer = createServer(aedes);
tcpServer.listen(TCP_PORT, () => {
  console.log(`🚀 MQTT TCP Broker running on port ${TCP_PORT}`);
});

const wsServer = createServer(aedes, { ws: true });
wsServer.listen(WS_PORT, () => {
  console.log(`🌐 MQTT WebSocket Broker running on port ${WS_PORT}`);
});
