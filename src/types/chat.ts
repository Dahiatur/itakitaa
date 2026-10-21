/** Wire shape shared by the chat API, Pusher payload, and React panel. */
export type ChatMessageDto = {
  id: string;
  content: string;
  createdAt: string;
  sender: { id: string; name: string };
};
