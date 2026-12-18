"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import mqtt, { MqttClient } from "mqtt";
import { readBranchId } from "@/lib/authStorage";

const MQTT_WS_URL =
  process.env.NEXT_PUBLIC_MQTT_WS_URL || "ws://localhost:8888";

type MessageHandler = (topic: string, payload: unknown) => void;

interface MqttContextValue {
  isConnected: boolean;
  branchId?: string;
  subscribe: (topic: string, handler: MessageHandler) => () => void;
}

const MqttContext = createContext<MqttContextValue | null>(null);

export function MqttProvider({
  children,
  enabled = true,
  branchId: propBranchId,
}: {
  children: React.ReactNode;
  enabled?: boolean;
  branchId?: string;
}) {
  const [isConnected, setIsConnected] = useState(false);
  const clientRef = useRef<MqttClient | null>(null);
  const handlersRef = useRef(new Map<string, Set<MessageHandler>>());
  const effectiveBranchId = useMemo(
    () => propBranchId || readBranchId(),
    [propBranchId],
  );

  useEffect(() => {
    if (typeof window === "undefined" || !enabled) return;

    const token =
      localStorage.getItem("accessToken") ||
      sessionStorage.getItem("accessToken");

    if (!token) return;

    const client = mqtt.connect(MQTT_WS_URL, {
      username: "pos-client",
      password: token,
      reconnectPeriod: 3000,
    });

    clientRef.current = client;

    client.on("connect", () => {
      setIsConnected(true);
      handlersRef.current.forEach((_, topic) => {
        client.subscribe(topic, { qos: 1 });
      });
    });

    client.on("close", () => setIsConnected(false));

    client.on("message", (topic, message) => {
      const topicHandlers = handlersRef.current.get(topic);
      if (!topicHandlers || topicHandlers.size === 0) return;

      try {
        const parsed = JSON.parse(message.toString());
        topicHandlers.forEach((handler) => handler(topic, parsed));
      } catch (err) {
        console.error(`[MQTT] Payload tidak valid pada topic ${topic}:`, err);
      }
    });

    return () => {
      client.end();
      clientRef.current = null;
      setIsConnected(false);
    };
  }, [enabled]);

  const subscribe = useCallback((topic: string, handler: MessageHandler) => {
    let topicHandlers = handlersRef.current.get(topic);
    const isFirstSubscriber = !topicHandlers;

    if (!topicHandlers) {
      topicHandlers = new Set();
      handlersRef.current.set(topic, topicHandlers);
    }

    topicHandlers.add(handler);

    if (isFirstSubscriber && clientRef.current?.connected) {
      clientRef.current.subscribe(topic, { qos: 1 });
    }

    return () => {
      const current = handlersRef.current.get(topic);
      if (!current) return;

      current.delete(handler);
      if (current.size === 0) {
        handlersRef.current.delete(topic);
        clientRef.current?.unsubscribe(topic);
      }
    };
  }, []);

  const value = useMemo(
    () => ({ isConnected, branchId: effectiveBranchId, subscribe }),
    [isConnected, effectiveBranchId, subscribe],
  );

  return <MqttContext.Provider value={value}>{children}</MqttContext.Provider>;
}

export function useMqtt() {
  const ctx = useContext(MqttContext);
  if (!ctx) {
    throw new Error("useMqtt harus digunakan di dalam <MqttProvider>");
  }
  return ctx;
}
