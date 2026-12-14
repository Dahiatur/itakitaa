import type { ContactKind } from "@/lib/flags";

/** Wire shape shared by the chat API, Pusher payload, and React panel. */
export type ChatMessageDto = {
  id: string;
  /** Contact details are already masked (D066). */
  content: string;
  /** Kinds of detail that were hidden from this message, if any. */
  hidden: ContactKind[];
  createdAt: string;
  sender: { id: string; name: string };
};
