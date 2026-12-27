import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { supportTicketService } from "../services/support";
import type { Account, SupportTicket } from "../types";

interface Props {
  account: Account | null;
}

const CATEGORIES = ["billing", "bug", "feature", "account", "other"] as const;

export function SupportScreen({ account }: Props) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("bug");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const load = useCallback(async () => {
    const list = await supportTicketService.list();
    setTickets(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const tick = setInterval(() => {
      setCooldown((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const submit = async () => {
    if (!account) {
      Alert.alert("Sign in required", "Sign in to submit a support ticket.");
      return;
    }
    if (cooldown > 0) {
      Alert.alert("Please wait", `You can submit another ticket in ${Math.ceil(cooldown / 60)} minutes.`);
      return;
    }
    if (!subject.trim() || !message.trim()) {
      Alert.alert("Missing fields", "Subject and message are required.");
      return;
    }
    setSubmitting(true);
    try {
      await supportTicketService.create({
        category,
        subject: subject.trim(),
        message: message.trim(),
        contactEmail: account.email ?? "",
        userId: account.id ?? "",
        appVersion: "2.3.0",
      });
      setSubject("");
      setMessage("");
      setCooldown(2 * 60 * 60);
      await load();
    } catch (error) {
      Alert.alert("Submit failed", "Try again later.");
    } finally {
      setSubmitting(false);
    }
  };

  const cancel = async (id: string) => {
    await supportTicketService.cancel(id);
    await load();
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 18, fontWeight: "700" }}>Support</Text>
      <Text style={{ fontSize: 12, color: "#666" }}>We reply within 72 hours.</Text>

      <Text style={{ fontWeight: "600" }}>Category</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {CATEGORIES.map((item) => (
          <Pressable
            key={item}
            onPress={() => setCategory(item)}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 12,
              backgroundColor: category === item ? "#2563eb" : "#e5e7eb",
            }}
          >
            <Text style={{ color: category === item ? "#fff" : "#111" }}>{item}</Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        value={subject}
        onChangeText={setSubject}
        placeholder="Subject"
        style={{ borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 8 }}
      />
      <TextInput
        value={message}
        onChangeText={setMessage}
        placeholder="Message"
        multiline
        style={{ borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 8, minHeight: 100 }}
      />

      <Pressable
        onPress={submit}
        disabled={submitting}
        style={{ padding: 10, backgroundColor: "#2563eb", borderRadius: 8, alignItems: "center" }}
      >
        <Text style={{ color: "#fff", fontWeight: "700" }}>
          {submitting ? "Submitting…" : "Submit ticket"}
        </Text>
      </Pressable>

      <Text style={{ marginTop: 12, fontWeight: "700" }}>Your tickets</Text>
      {tickets.map((ticket) => (
        <View key={ticket.id} style={{ borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 8, padding: 10, gap: 4 }}>
          <Text style={{ fontWeight: "600" }}>
            {ticket.subject} · {ticket.status}
          </Text>
          <Text style={{ fontSize: 12, color: "#666" }}>
            {ticket.category} · {new Date(ticket.createdAt).toLocaleString()}
          </Text>
          <Text>{ticket.message}</Text>
          {ticket.replies?.map((reply) => (
            <View key={reply.id} style={{ marginTop: 6, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: "#93c5fd" }}>
              <Text style={{ fontSize: 12, color: "#1d4ed8" }}>{reply.author}</Text>
              <Text>{reply.message}</Text>
            </View>
          ))}
          {ticket.status === "open" ? (
            <Pressable onPress={() => cancel(ticket.id)} style={{ marginTop: 6 }}>
              <Text style={{ color: "#dc2626" }}>Cancel ticket</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}
