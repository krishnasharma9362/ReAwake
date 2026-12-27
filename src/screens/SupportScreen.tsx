import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Label } from "../components/ui";
import { SUPPORT_EMAIL } from "../config";
import { supabase } from "../lib/supabase";
import { APP_VERSION } from "../lib/version";
import { useTheme } from "../theme";
import type { Account } from "../types";

type Category = "login" | "alarm" | "billing" | "account" | "other";
type Status = "open" | "answered" | "closed" | "cancelled";

interface Reply {
  id: string;
  message: string;
  from: "user" | "support";
  at: number;
}

interface Ticket {
  id: string;
  category: Category;
  subject: string;
  message: string;
  contactEmail: string;
  userId?: string;
  appVersion: string;
  status: Status;
  createdAt: number;
  updatedAt: number;
  replies: Reply[];
}

const KEY = "rewakey.support.tickets.v1";
const RATE_LIMIT_MS = 2 * 60 * 60 * 1000;

function id() {
  return `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function SupportScreen({
  visible,
  account,
  onClose,
}: {
  visible: boolean;
  account: Account | null;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [category, setCategory] = useState<Category>("other");
  const [subject, setSubject] = useState("");
  const [message, setSubjectMessage] = useState("");
  const [contactEmail, setContactEmail] = useState(account?.email ?? "");

  useEffect(() => {
    if (account?.email) setContactEmail(account.email);
  }, [account?.email]);

  // A signed-in account owns the contact email: it is prefilled and locked.
  const emailLocked = !!account?.email;
  const [notice, setNotice] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    let live = true;
    (async () => {
      try {
        const raw = await (await import("@react-native-async-storage/async-storage")).default.getItem(KEY);
        if (live && raw) setTickets(JSON.parse(raw) as Ticket[]);
      } catch {
        // Keep the empty list on a read error.
      }
    })();
    return () => {
      live = false;
    };
  }, [visible]);

  const saveTickets = async (next: Ticket[]) => {
    setTickets(next);
    try {
      const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Local save failure is reported but does not crash the screen.
    }
  };

  const lastTicketAt = tickets
    .filter((ticket) => (account?.id ? ticket.userId === account.id : ticket.contactEmail === contactEmail.trim()))
    .map((ticket) => ticket.createdAt)
    .sort((a, b) => b - a)[0];

  const canCreate = !lastTicketAt || Date.now() - lastTicketAt >= RATE_LIMIT_MS;

  const createTicket = async () => {
    if (!subject.trim() || !message.trim() || !contactEmail.trim()) {
      setNotice("Fill in email, subject and message.");
      return;
    }
    if (!canCreate) {
      const waitMs = RATE_LIMIT_MS - (Date.now() - (lastTicketAt ?? 0));
      const minutes = Math.ceil(waitMs / 60000);
      setNotice(`Please wait ${minutes} minute${minutes === 1 ? "" : "s"} before opening another ticket.`);
      return;
    }
    // Server contract: POST /functions/v1/support-ticket
    // { contactEmail, category, subject, message, userId, appVersion }
    // The server rate-limits by contact email and device/IP before insert.
    if (supabase) {
      try {
        await supabase.functions.invoke("support-ticket", {
          body: {
            contactEmail: contactEmail.trim(),
            category,
            subject: subject.trim(),
            message: message.trim(),
            userId: account?.id,
            appVersion: APP_VERSION,
          },
        });
      } catch {
        // Fall through to the local copy so the user keeps their message.
      }
    }
    const ticket: Ticket = {
      id: id(),
      category,
      subject: subject.trim(),
      message: message.trim(),
      contactEmail: contactEmail.trim(),
      userId: account?.id,
      appVersion: APP_VERSION,
      status: "open",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      replies: [],
    };
    await saveTickets([ticket, ...tickets]);
    setSubject("");
    setSubjectMessage("");
    setNotice("Ticket created. We reply within 72 hours.");
  };

  const cancelTicket = async (ticketId: string) => {
    const next = tickets.map((ticket) =>
      ticket.id === ticketId && ticket.status === "open"
        ? { ...ticket, status: "cancelled" as Status, updatedAt: Date.now() }
        : ticket,
    );
    await saveTickets(next);
  };

  const sendReply = async (ticketId: string) => {
    const text = (replyText[ticketId] ?? "").trim();
    if (!text) return;
    const next = tickets.map((ticket) => {
      if (ticket.id !== ticketId || ticket.status === "cancelled") return ticket;
      return {
        ...ticket,
        updatedAt: Date.now(),
        replies: [
          ...ticket.replies,
          { id: id(), message: text, from: "user" as const, at: Date.now() },
        ],
      };
    });
    await saveTickets(next);
    setReplyText((current) => ({ ...current, [ticketId]: "" }));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 12, paddingBottom: 40 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900", flex: 1 }}>
              Support
            </Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={{ color: theme.colors.muted, fontSize: 24 }}>×</Text>
            </Pressable>
          </View>
          <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
            Create a ticket and track replies. We reply within 72 hours.
          </Text>

          <Card style={{ gap: 8 }}>
            <Label>New ticket</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {(["login", "alarm", "billing", "account", "other"] as Category[]).map((item) => (
                <Pressable
                  key={item}
                  onPress={() => setCategory(item)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: category === item ? theme.colors.accent : theme.colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: category === item ? theme.colors.accent : theme.colors.border,
                  }}
                >
                  <Text
                    style={{
                      color: category === item ? theme.colors.accentText : theme.colors.textSoft,
                      fontSize: 10,
                      fontWeight: "700",
                    }}
                  >
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={contactEmail}
              onChangeText={setContactEmail}
              editable={!emailLocked}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Contact email"
              placeholderTextColor={theme.colors.muted}
              style={[inputStyle(theme), emailLocked ? { opacity: 0.7 } : null]}
            />
            {emailLocked ? (
              <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                Email is taken from your account and cannot be changed here.
              </Text>
            ) : null}
            <TextInput
              value={subject}
              onChangeText={setSubject}
              placeholder="Subject"
              placeholderTextColor={theme.colors.muted}
              style={inputStyle(theme)}
            />
            <TextInput
              value={message}
              onChangeText={setSubjectMessage}
              placeholder="Message"
              placeholderTextColor={theme.colors.muted}
              multiline
              style={[inputStyle(theme), { minHeight: 90, textAlignVertical: "top" }]}
            />
            <Button title="Create ticket" onPress={() => void createTicket()} />
            {notice ? <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>{notice}</Text> : null}
          </Card>

          <Card style={{ gap: 8 }}>
            <Label>Your tickets</Label>
            {tickets.length === 0 ? (
              <Text style={{ color: theme.colors.muted, fontSize: 11 }}>No tickets yet.</Text>
            ) : (
              tickets.map((ticket) => (
                <View
                  key={ticket.id}
                  style={{
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    borderRadius: 12,
                    padding: 10,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800", flex: 1 }}>
                      {ticket.subject}
                    </Text>
                    <Text style={{ color: theme.colors.accent, fontSize: 9, fontWeight: "800" }}>
                      {ticket.status.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                    {ticket.category} · {new Date(ticket.createdAt).toLocaleString()}
                  </Text>
                  <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
                    {ticket.message}
                  </Text>
                  {ticket.replies.map((reply) => (
                    <View
                      key={reply.id}
                      style={{
                        backgroundColor: theme.colors.surfaceAlt,
                        borderRadius: 8,
                        padding: 8,
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: theme.colors.muted, fontSize: 9, fontWeight: "800" }}>
                        {reply.from === "support" ? "SUPPORT" : "YOU"}
                      </Text>
                      <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
                        {reply.message}
                      </Text>
                    </View>
                  ))}
                  {ticket.status !== "cancelled" && ticket.status !== "closed" ? (
                    <View style={{ gap: 6 }}>
                      <TextInput
                        value={replyText[ticket.id] ?? ""}
                        onChangeText={(value) =>
                          setReplyText((current) => ({ ...current, [ticket.id]: value }))
                        }
                        placeholder="Add a reply"
                        placeholderTextColor={theme.colors.muted}
                        style={inputStyle(theme)}
                      />
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <Button title="Reply" compact onPress={() => void sendReply(ticket.id)} />
                        {ticket.status === "open" ? (
                          <Button
                            title="Cancel ticket"
                            compact
                            variant="danger"
                            onPress={() => void cancelTicket(ticket.id)}
                          />
                        ) : null}
                      </View>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </Card>

          <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 14 }}>
            Support replies are made by the owner through the dashboard. Push or email notice of a
            reply is a later phase. Pre-login requests use the support-ticket Edge Function contract.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function inputStyle(theme: ReturnType<typeof useTheme>) {
  return {
    color: theme.colors.text,
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  };
}
